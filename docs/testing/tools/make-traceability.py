"""Builds REQUIREMENTS_TRACEABILITY.md and fails if anything is unmapped or refers to something that does not exist.

Chain: requirement -> business rules -> tables -> endpoints -> workflows -> tests -> implementation stage.
Rules and acceptance criteria are read from docs/product, endpoints from the API spec, tables from schema.sql.

    python docs/testing/tools/make-traceability.py
"""
import pathlib
import re
import sys

sys.dont_write_bytecode = True
ROOT = pathlib.Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "docs" / "api" / "tools"))
from api_spec import E  # noqa: E402

read = lambda p: (ROOT / p).read_text(encoding="utf-8")
frs = read("docs/product/FUNCTIONAL_REQUIREMENTS.md")
acs = re.findall(r"^\| (AC-[A-Z]+-\d+) \|", read("docs/product/ACCEPTANCE_CRITERIA.md"), re.M)
rules = set(re.findall(r"BR-[A-Z0-9]+-\d+", read("docs/product/BUSINESS_RULES.md")))
tables = set(re.findall(r"^CREATE TABLE dbo\.(\w+)", read("docs/database/schema.sql"), re.M))
workflows = set(re.findall(r"^## (WF-\d+)", read("docs/architecture/BUSINESS_WORKFLOWS.md"), re.M))
extra_tests = set(re.findall(r"^\| (T-[A-Z]+-\d+) \|", read("docs/testing/TEST_STRATEGY.md"), re.M))
sec_tests = set(re.findall(r"^\| (SEC-\d+) \|", read("docs/security/SECURITY_TEST_PLAN.md"), re.M))
e2e = set(re.findall(r"^\| (E2E-\d+) \|", read("docs/testing/TEST_STRATEGY.md"), re.M))
stages = set(re.findall(r"^## Stage (\d\d)", read("docs/implementation/IMPLEMENTATION_ROADMAP.md"), re.M))

requirements = []  # (id, text, rules, pages, acceptance)
for line in frs.splitlines():
    m = re.match(r"^\| ((?:FR-[A-Z]+|NFR)-\d+) \| (.*?) \| (.*?) \| (.*?) \| (.*?) \|$", line)
    if m:
        requirements.append(m.groups())

# requirement -> (tables, workflows, extra tests, stages)
MAP = {
    "FR-CAT-01": ("Products ProductTranslations", "WF-04", "E2E-04", "04"),
    "FR-CAT-02": ("Brands Products", "", "", "04"),
    "FR-CAT-03": ("Categories CategoryTranslations", "", "T-DB-01", "04"),
    "FR-CAT-04": ("ProductOptions ProductOptionValues ProductVariants", "WF-04", "E2E-04", "04"),
    "FR-CAT-05": ("ProductVariants", "", "T-DB-01", "04"),
    "FR-CAT-06": ("ProductImages ProductImageTranslations", "WF-04", "SEC-15 SEC-16 T-CAT-01", "04"),
    "FR-CAT-07": ("ProductVariants InventoryItems", "", "", "04 05"),
    "FR-CAT-08": ("Products ProductTranslations ProductVariants", "", "", "04"),
    "FR-CAT-09": ("Products", "WF-04", "T-CAT-01", "04"),
    "FR-INV-01": ("InventoryItems", "WF-05", "", "05"),
    "FR-INV-02": ("InventoryItems StockMovements", "WF-05", "T-INV-01", "05"),
    "FR-INV-03": ("StockMovements", "WF-05", "", "05"),
    "FR-INV-04": ("InventoryItems StoreSettings", "", "", "05 08"),
    "FR-INV-05": ("InventoryItems StockMovements", "WF-13", "SEC-10", "07"),
    "FR-CART-01": ("Carts CartItems", "WF-03", "E2E-01", "06"),
    "FR-CART-02": ("CartItems", "", "", "06"),
    "FR-CART-03": ("Carts CartItems", "WF-03", "E2E-01", "06"),
    "FR-CART-04": ("Carts CartItems", "", "", "06"),
    "FR-CART-05": ("CartItems ProductVariants InventoryItems", "", "SEC-09", "06"),
    "FR-CHK-01": ("AspNetUsers Orders", "WF-06", "SEC-06", "07"),
    "FR-CHK-02": ("CustomerAddresses Orders", "WF-06", "", "06 07"),
    "FR-CHK-03": ("StoreSettings Orders", "WF-06", "", "07"),
    "FR-CHK-04": ("Coupons CouponRedemptions", "WF-06 WF-08", "SEC-11", "07"),
    "FR-CHK-05": ("Orders OrderItems", "WF-06 WF-08", "SEC-09", "07"),
    "FR-CHK-06": ("Orders", "WF-06 WF-07", "E2E-01", "07"),
    "FR-CHK-07": ("Orders Carts", "WF-06", "", "07"),
    "FR-ORD-01": ("Orders OrderStatusHistory", "WF-14 WF-15", "T-ORD-01 T-ORD-03 E2E-05", "07"),
    "FR-ORD-02": ("Orders OrderItems", "", "SEC-07", "07"),
    "FR-ORD-03": ("Orders StockMovements CouponRedemptions", "WF-14", "T-ORD-01 E2E-03", "07"),
    "FR-ORD-04": ("Orders OrderItems Invoices", "", "", "07"),
    "FR-ORD-05": ("Orders OrderStatusHistory", "WF-15", "E2E-05", "07 08"),
    "FR-PAY-01": ("Orders", "WF-06", "E2E-01", "07"),
    "FR-PAY-02": ("PaymentAttempts PaymentNotifications", "WF-07", "T-PAY-01 SEC-12 E2E-02", "07"),
    "FR-PAY-03": ("Orders PaymentAttempts", "WF-07 WF-09", "", "07"),
    "FR-PAY-04": ("PaymentAttempts PaymentNotifications", "WF-12", "SEC-13", "07"),
    "FR-PAY-05": ("PaymentAttempts", "WF-07", "SEC-14", "07"),
    "FR-PAY-06": ("PaymentAttempts Refunds Orders", "WF-09 WF-10 WF-11 WF-12 WF-16", "T-ORD-02 T-PAY-02 T-PAY-03 E2E-06", "07"),
    "FR-PRC-01": ("ProductVariants", "", "T-DB-01", "04"),
    "FR-PRC-02": ("Coupons", "", "", "07"),
    "FR-PRC-03": ("Coupons CouponRedemptions", "WF-06", "SEC-11", "07"),
    "FR-PRC-04": ("StoreSettings Orders", "WF-06", "", "07 08"),
    "FR-PRC-05": ("Invoices Orders", "WF-06 WF-08", "", "07"),
    "FR-USR-01": ("AspNetUsers AuthSessions RefreshTokens", "WF-01 WF-02", "T-AUTH-01 T-AUTH-02 T-AUTH-03 T-AUTH-04 SEC-01", "02"),
    "FR-USR-02": ("AspNetUsers AuthSessions", "WF-01", "SEC-05", "02"),
    "FR-USR-03": ("AspNetUsers CustomerAddresses", "", "SEC-07", "06"),
    "FR-USR-04": ("AspNetUsers AuthSessions", "WF-17", "E2E-07 SEC-05", "08"),
    "FR-USR-05": ("AspNetRoles AspNetUserRoles", "WF-01", "T-AUTH-01", "02"),
    "FR-USR-06": ("Orders CustomerAddresses Carts", "", "SEC-06 SEC-07 SEC-08", "02 06 07"),
    "FR-DSH-01": ("Orders", "", "", "08"),
    "FR-DSH-02": ("Orders", "", "", "08"),
    "FR-DSH-03": ("AspNetUsers", "", "", "08"),
    "FR-DSH-04": ("InventoryItems", "", "", "08"),
    "FR-DSH-05": ("Orders", "", "", "08"),
    "FR-DSH-06": ("OrderItems Orders", "", "", "08"),
    "FR-DSH-07": ("Orders", "", "", "08"),
    "FR-NTF-01": ("EmailOutbox StoreSettings", "WF-06", "", "07 08"),
    "FR-LOG-01": ("AuditLogEntries", "WF-05 WF-15", "SEC-23", "02 08"),
    "FR-SET-01": ("StoreSettings", "", "", "08"),
    "FR-SET-02": ("StoreSettings", "", "", "08"),
    "FR-SET-03": ("StoreSettings", "", "T-DB-01", "08"),
    "FR-SET-04": ("StoreSettings", "", "SEC-17", "08"),
    "NFR-01": ("", "", "", "01 09"),
    "NFR-02": ("Orders", "", "T-DB-01", "01"),
    "NFR-03": ("", "", "", "01 09"),
    "NFR-04": ("AuthSessions RefreshTokens", "WF-02", "SEC-03 SEC-04 SEC-05 SEC-20", "02"),
    "NFR-05": ("", "", "SEC-08", "02 09"),
    "NFR-06": ("Orders InventoryItems Coupons PaymentAttempts", "WF-06 WF-13 WF-14", "SEC-10 SEC-11", "07"),
    "NFR-07": ("", "", "SEC-18 SEC-19 SEC-21 SEC-22", "09"),
    "NFR-08": ("", "", "", "03 09"),
    "NFR-09": ("", "", "E2E-09", "03 09"),
    "NFR-10": ("", "", "", "03"),
    "NFR-11": ("ProductTranslations CategoryTranslations", "", "E2E-08", "02 04"),
    "NFR-12": ("", "", "E2E-08", "02 03"),
    "NFR-13": ("Orders", "", "", "01 07"),
    "NFR-14": ("", "", "", "03 09"),
    "NFR-15": ("", "", "", "01 09"),
    "NFR-16": ("", "", "", "09"),
    "NFR-17": ("", "", "", "01 09"),
    "NFR-18": ("StoreSettings", "", "", "09"),
}

problems = []
ids = [r[0] for r in requirements]
problems += [f"no mapping for {i}" for i in ids if i not in MAP]
problems += [f"mapping for unknown requirement {i}" for i in MAP if i not in ids]

endpoint_reqs = {}
for e in E:
    for r in e["reqs"]:
        if r not in ids:
            problems.append(f"endpoint {e['op']} cites unknown {r}")
        endpoint_reqs.setdefault(r, []).append(e["op"])
    if e["rules"] != "-":
        for token in re.findall(r"BR-[A-Z0-9]+-\d+", e["rules"]):
            if token not in rules:
                problems.append(f"endpoint {e['op']} cites unknown rule {token}")
    if not e["reqs"]:
        problems.append(f"endpoint {e['op']} traces to no requirement")
problems += [f"functional requirement {i} has no endpoint" for i in ids if i.startswith("FR-") and i not in endpoint_reqs]

mapped_ac = set()
rows = []
for rid, text, br, pages, ac in requirements:
    if rid not in MAP:
        continue
    t, wf, tests, st = (x.split() for x in MAP[rid])
    problems += [f"{rid}: unknown table {x}" for x in t if x not in tables]
    problems += [f"{rid}: unknown workflow {x}" for x in wf if x not in workflows]
    problems += [f"{rid}: unknown test {x}" for x in tests if x not in extra_tests | sec_tests | e2e]
    problems += [f"{rid}: unknown stage {x}" for x in st if x not in stages]
    found = re.findall(r"AC-[A-Z]+-\d+", ac)
    if not found:
        problems.append(f"{rid}: no acceptance criterion")
    mapped_ac.update(found)
    rows.append((rid, br, t, endpoint_reqs.get(rid, []), wf, found + tests, st))

problems += [f"acceptance criterion {a} is not linked to any requirement" for a in acs if a not in mapped_ac]
problems += [f"unknown acceptance criterion {a}" for a in mapped_ac if a not in acs]
used_wf = {w for r in rows for w in r[4]}
problems += [f"workflow {w} traces to no requirement" for w in sorted(workflows - used_wf)]

dash = lambda xs, sep=", ": sep.join(xs) if xs else "—"
fr = [r for r in rows if r[0].startswith("FR-")]
out = ["# Requirements Traceability", "",
       "Generated by [tools/make-traceability.py](tools/make-traceability.py), which fails if a requirement or acceptance criterion is unmapped, or if a table, endpoint, workflow, test or stage named here does not exist. It checks that links exist, not that each design is correct.",
       "", "Requirement text and pages: [FUNCTIONAL_REQUIREMENTS.md](../product/FUNCTIONAL_REQUIREMENTS.md). Tests: `AC-*` [acceptance criteria](../product/ACCEPTANCE_CRITERIA.md), `T-*` and `E2E-*` [test strategy](TEST_STRATEGY.md), `SEC-*` [security tests](../security/SECURITY_TEST_PLAN.md). Stages: [roadmap](../implementation/IMPLEMENTATION_ROADMAP.md).",
       "", "## Coverage", "", "| Item | Count | Traced |", "|---|---|---|",
       f"| Functional requirements | {len(fr)} | {len(fr)} |",
       f"| Quality requirements | {len(rows) - len(fr)} | {len(rows) - len(fr)} |",
       f"| Acceptance criteria | {len(acs)} | {len(mapped_ac & set(acs))} |",
       f"| API endpoints | {len(E)} | {sum(1 for e in E if e['reqs'])} |",
       f"| Workflows | {len(workflows)} | {len(used_wf)} |",
       "", "## Matrix", "", "| Requirement | Rules | Tables | API operations | Workflows | Tests | Stage |", "|---|---|---|---|---|---|---|"]
for rid, br, t, ops, wf, tests, st in rows:
    out.append(f"| {rid} | {br} | {dash(t)} | {dash(ops)} | {dash(wf)} | {dash(tests)} | {dash(st)} |")

if problems:
    print("\n".join("PROBLEM: " + p for p in problems))
    sys.exit(1)
(ROOT / "docs/testing/REQUIREMENTS_TRACEABILITY.md").write_text("\n".join(out) + "\n", encoding="utf-8")
print(f"requirements: {len(fr)} functional + {len(rows) - len(fr)} quality; acceptance criteria: {len(mapped_ac & set(acs))}/{len(acs)}; endpoints: {len(E)}; workflows: {len(used_wf)}/{len(workflows)}; problems: 0")
