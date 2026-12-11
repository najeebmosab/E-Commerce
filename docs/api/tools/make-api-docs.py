"""Generates ../openapi.yaml and ../API_ENDPOINTS.md from api_spec.py and checks them for consistency.

    python docs/api/tools/make-api-docs.py
"""
import pathlib
import re
import sys

import yaml

sys.dont_write_bytecode = True
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from api_spec import E, ENUMS, ERRORS, RATE_LIMITS, S  # noqa: E402

OUT = pathlib.Path(__file__).resolve().parents[1]
problems = []

SCALARS = {
    "str": {"type": "string"}, "text": {"type": "string"}, "email": {"type": "string", "format": "email", "maxLength": 256},
    "int": {"type": "integer", "format": "int64"}, "money": {"type": "number", "format": "decimal", "multipleOf": 0.01},
    "bool": {"type": "boolean"}, "uuid": {"type": "string", "format": "uuid"}, "datetime": {"type": "string", "format": "date-time"},
    "binary": {"type": "string", "format": "binary"}, "object": {"type": "object", "additionalProperties": True},
}


def to_schema(spec):
    if spec.startswith("[") and spec.endswith("]"):
        return {"type": "array", "items": to_schema(spec[1:-1])}
    if spec.startswith("@"):
        name = spec[1:]
        if name not in S and name not in ENUMS:
            problems.append(f"unknown schema {name}")
        return {"$ref": f"#/components/schemas/{name}"}
    if spec.startswith("enum:"):
        return {"type": "string", "enum": spec[5:].split("|")}
    base, _, length = spec.partition(":")
    if base not in SCALARS:
        problems.append(f"unknown type {spec}")
        return {}
    out = dict(SCALARS[base])
    if length:
        out["maxLength"] = int(length)
    return out


schemas = {name: {"type": "string", "enum": values.split("|")} for name, values in ENUMS.items()}
for name, fields in S.items():
    props, required = {}, []
    for field, spec in fields.items():
        optional = spec.endswith("?")
        props[field] = to_schema(spec.rstrip("?"))
        if not optional:
            required.append(field)
    obj = {"type": "object", "properties": props}
    if required:
        obj["required"] = required
    if name.endswith("Request") or name.endswith("Input"):
        obj["additionalProperties"] = False
    schemas[name] = obj

SECURITY = {"public": [], "user": [{"bearer": []}], "customer": [{"bearer": []}], "admin": [{"bearer": []}],
            "cookie": [{"refreshCookie": []}], "signature": [{"gatewaySignature": []}]}
AUTH_TEXT = {"public": "None", "user": "Bearer, any role", "customer": "Bearer, Customer", "admin": "Bearer, Admin",
             "cookie": "Refresh cookie + `X-CSRF`", "signature": "HMAC signature"}


def implied_errors(e):
    codes = []
    if e["auth"] in ("user", "customer", "admin"):
        codes += ["unauthenticated", "session_expired"]
    if e["auth"] in ("customer", "admin"):
        codes.append("forbidden")
    codes += ["rate_limited", "internal_error"]
    return codes


paths = {}
seen_ops, seen_routes, used_errors = set(), set(), set()
for e in E:
    if e["op"] in seen_ops:
        problems.append(f"duplicate operationId {e['op']}")
    seen_ops.add(e["op"])
    route = (e["method"], re.sub(r"\{[^}]+\}", "{}", e["path"]))
    if route in seen_routes:
        problems.append(f"duplicate route {route}")
    seen_routes.add(route)
    if e["path"].startswith("/admin") != (e["auth"] == "admin"):
        problems.append(f"{e['op']}: /admin prefix and admin role disagree")
    if e["auth"] == "customer" and e["own"] == "-":
        problems.append(f"{e['op']}: customer endpoint without an ownership rule")

    codes = e["errors"] + [c for c in implied_errors(e) if c not in e["errors"]]
    for c in codes:
        if c not in ERRORS:
            problems.append(f"{e['op']}: unknown error code {c}")
    used_errors.update(codes)

    params = []
    for name in re.findall(r"\{([^}]+)\}", e["path"]):
        typ = "uuid" if name == "customerId" else "str" if name in ("slug", "orderNumber", "sessionReference", "storageKey") else "int"
        params.append({"name": name, "in": "path", "required": True, "schema": to_schema(typ)})
    for name, typ, note in e["query"]:
        p = {"name": name, "in": "query", "required": False, "schema": to_schema(typ)}
        if note:
            p["description"] = note
        params.append(p)
    if "Idempotency-Key" in e["idem"]:
        params.append({"name": "Idempotency-Key", "in": "header", "required": True, "schema": to_schema("uuid")})
    if e["auth"] == "cookie" or e["op"] in ("login", "register"):
        params.append({"name": "X-CSRF", "in": "header", "required": True, "schema": {"type": "string", "enum": ["1"]}})
    if e["auth"] == "signature":
        params.append({"name": "X-SimPay-Timestamp", "in": "header", "required": True, "schema": {"type": "string"}})

    op = {"operationId": e["op"], "tags": [e["tag"]], "summary": e["summary"], "security": SECURITY[e["auth"]]}
    if e["auth"] in ("customer", "admin"):
        op["x-required-role"] = e["auth"].capitalize()
    if e["own"] != "-":
        op["x-ownership"] = e["own"]
    if e["rules"] != "-":
        op["x-business-rules"] = e["rules"]
    if e["reqs"]:
        op["x-requirements"] = e["reqs"]
    if e["validation"]:
        op["description"] = e["validation"]
    op["x-rate-limit"] = RATE_LIMITS[e["limit"]]
    if params:
        op["parameters"] = params
    if e["req"]:
        media = "multipart/form-data" if e["multipart"] else "application/json"
        op["requestBody"] = {"required": True, "content": {media: {"schema": to_schema("@" + e["req"])}}}
    ok = {"description": "Success"}
    if e["res"] == "binary":
        ok["content"] = {"image/webp": {"schema": to_schema("binary")}}
    elif e["res"]:
        ok["content"] = {"application/json": {"schema": to_schema("@" + e["res"])}}
    responses = {str(e["status"]): ok}
    if e["op"] == "placeOrder":
        responses["200"] = {"description": "Replay of an earlier request: the same order", "content": ok["content"]}
    by_status = {}
    for c in codes:
        if c in ERRORS:
            by_status.setdefault(ERRORS[c][0], []).append(c)
    for status, cs in sorted(by_status.items()):
        responses[str(status)] = {"description": "Codes: " + ", ".join(cs),
                                  "content": {"application/problem+json": {"schema": to_schema("@Problem")}}}
    op["responses"] = responses
    paths.setdefault(e["path"], {})[e["method"]] = op

unused = set(ERRORS) - used_errors
if unused:
    problems.append(f"error codes never used: {sorted(unused)}")

doc = {
    "openapi": "3.1.0",
    "info": {"title": "e-ecommerc API", "version": "1.0.0",
             "description": "Design contract from Phase 03. Not yet implemented. Generated by docs/api/tools/make-api-docs.py."},
    "servers": [{"url": "/api/v1", "description": "Same origin as the web application"}],
    "tags": [{"name": t} for t in dict.fromkeys(e["tag"] for e in E)],
    "paths": paths,
    "components": {
        "securitySchemes": {
            "bearer": {"type": "http", "scheme": "bearer", "bearerFormat": "JWT"},
            "refreshCookie": {"type": "apiKey", "in": "cookie", "name": "__Secure-rt"},
            "gatewaySignature": {"type": "apiKey", "in": "header", "name": "X-SimPay-Signature"},
        },
        "schemas": schemas,
    },
}

# every schema should be reachable from an operation
text = yaml.safe_dump(doc["paths"])
reach, frontier = set(), set(re.findall(r"#/components/schemas/(\w+)", text))
while frontier:
    n = frontier.pop()
    reach.add(n)
    frontier |= set(re.findall(r"#/components/schemas/(\w+)", yaml.safe_dump(schemas.get(n, {})))) - reach
orphans = set(schemas) - reach
if orphans:
    problems.append(f"schemas not used by any operation: {sorted(orphans)}")


class NoAlias(yaml.SafeDumper):
    def ignore_aliases(self, data):
        return True


(OUT / "openapi.yaml").write_text(yaml.dump(doc, Dumper=NoAlias, sort_keys=False, allow_unicode=True, width=1000), encoding="utf-8")


def fields_line(name):
    return ", ".join(f"`{f}`{'?' if s.endswith('?') else ''}" for f, s in S[name].items())


md = ["# API Endpoints", "",
      "Generated from [tools/api_spec.py](tools/api_spec.py). Edit that file, not this one. Full schemas are in [openapi.yaml](openapi.yaml); conventions in [API_ARCHITECTURE.md](API_ARCHITECTURE.md); error codes in [API_ERROR_CONTRACT.md](API_ERROR_CONTRACT.md).",
      "", f"**{len(E)} endpoints.** Base path `/api/v1`. Every endpoint can also answer `429 rate_limited` and `500 internal_error`; authenticated ones `401`; role-restricted ones `403 forbidden`. These are not repeated below.", "",
      "## Summary", "", "| Group | Endpoints |", "|---|---|"]
for tag in dict.fromkeys(e["tag"] for e in E):
    md.append(f"| {tag} | {sum(e['tag'] == tag for e in E)} |")
current = None
for e in E:
    if e["tag"] != current:
        current = e["tag"]
        md += ["", f"## {current}"]
    md += ["", f"### `{e['method'].upper()} {e['path']}` ({e['op']})", "", e["summary"] + ".", "", "| | |", "|---|---|",
           f"| Authentication / role | {AUTH_TEXT[e['auth']]} |", f"| Ownership | {e['own']} |"]
    if e["query"]:
        md.append("| Query | " + "; ".join(f"`{n}`" + (f" ({d.replace('|', ' or ')})" if d else "") for n, _, d in e["query"]) + " |")
    if e["req"]:
        md.append(f"| Request `{e['req']}` | {fields_line(e['req'])} |")
    res = f"`{e['res']}`" if e["res"] else "no body"
    md.append(f"| Response | {e['status']}, {res}" + (f": {fields_line(e['res'])}" if e["res"] in S else "") + " |")
    if e["validation"]:
        md.append(f"| Validation | {e['validation']} |")
    own_errors = [c for c in e["errors"] if c not in ("rate_limited", "internal_error")]
    if own_errors:
        md.append("| Errors | " + ", ".join(f"{ERRORS[c][0]} `{c}`" for c in own_errors) + " |")
    if any(n == "page" for n, _, _ in e["query"]):
        md.append("| Pagination | `page`, `pageSize` |")
    if e["idem"]:
        md.append(f"| Idempotency | {e['idem']} |")
    md.append(f"| Rate limit | {RATE_LIMITS[e['limit']]} |")
    if e["rules"] != "-" or e["reqs"]:
        md.append(f"| Rules / requirements | {e['rules']} / {', '.join(e['reqs'])} |")
(OUT / "API_ENDPOINTS.md").write_text("\n".join(md) + "\n", encoding="utf-8")

# error table inside the error contract
contract = OUT / "API_ERROR_CONTRACT.md"
if contract.exists():
    table = ["| Code | HTTP | Meaning |", "|---|---|---|"] + [f"| `{c}` | {s} | {m} |" for c, (s, m) in ERRORS.items()]
    body = contract.read_text(encoding="utf-8")
    body = re.sub(r"<!-- codes:start -->.*<!-- codes:end -->", "<!-- codes:start -->\n" + "\n".join(table) + "\n<!-- codes:end -->", body, flags=re.S)
    contract.write_text(body, encoding="utf-8")

# per-endpoint table inside the authorization matrix
matrix = OUT.parent / "security" / "AUTHORIZATION_MATRIX.md"
if matrix.exists():
    ALLOW = {"public": "✓✓✓", "user": "—✓✓", "customer": "—✓—", "admin": "——✓"}
    rows = ["| Endpoint | Anonymous | Customer | Admin | Ownership |", "|---|---|---|---|---|"]
    for e in E:
        if e["auth"] in ALLOW:
            cells = list(ALLOW[e["auth"]])
        else:
            word = "refresh cookie" if e["auth"] == "cookie" else "gateway signature"
            cells = [word, word, word]
        rows.append(f"| `{e['method'].upper()} {e['path']}` | " + " | ".join(cells) + f" | {e['own'] if e['own'] != '-' else ''} |")
    body = matrix.read_text(encoding="utf-8")
    body = re.sub(r"<!-- matrix:start -->.*<!-- matrix:end -->", lambda _: "<!-- matrix:start -->\n" + "\n".join(rows) + "\n<!-- matrix:end -->", body, flags=re.S)
    matrix.write_text(body, encoding="utf-8")

print(f"endpoints: {len(E)}  paths: {len(paths)}  schemas: {len(schemas)}  error codes: {len(ERRORS)}")
for p in problems:
    print("PROBLEM:", p)
sys.exit(1 if problems else 0)
