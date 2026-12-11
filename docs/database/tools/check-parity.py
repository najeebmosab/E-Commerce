"""Compares a migrated database with schema.sql, without ever executing schema.sql. Read-only.

    pwsh docs/database/tools/validate-schema.ps1 -Dump model.json
    python docs/database/tools/check-parity.py model.json ECommerce_Dev [server]

Two differences are intentional (see MIGRATION_STRATEGY.md): a UNIQUE constraint in schema.sql may be a
unique index of the same name in the database, and __EFMigrationsHistory exists only in the database.
"""
import json
import re
import subprocess
import sys

model_path, database = sys.argv[1], sys.argv[2]
server = sys.argv[3] if len(sys.argv) > 3 else "localhost"
model = json.load(open(model_path, encoding="utf-8-sig"))
problems = []


def query(sql):
    wrapped = f"SET NOCOUNT ON; SET QUOTED_IDENTIFIER ON; SELECT CAST(({sql} FOR JSON PATH, INCLUDE_NULL_VALUES) AS nvarchar(max));"
    out = subprocess.run(["sqlcmd", "-S", server, "-d", database, "-E", "-C", "-b", "-y", "0", "-f", "65001", "-Q", wrapped],
                         capture_output=True, check=True).stdout.decode("utf-8-sig")
    text = "".join(out.splitlines())
    return json.loads(text[text.index("["):text.rindex("]") + 1]) if "[" in text else []


def compare(kind, expected, actual):
    for key in sorted(expected.keys() - actual.keys()):
        problems.append(f"{kind} missing in database: {key}")
    for key in sorted(actual.keys() - expected.keys()):
        problems.append(f"{kind} not in schema.sql: {key}")
    for key in sorted(expected.keys() & actual.keys()):
        if expected[key] != actual[key]:
            problems.append(f"{kind} differs: {key}\n    schema.sql {expected[key]}\n    database   {actual[key]}")


def norm_default(value):
    if value is None:
        return None
    # SQL Server stores bit defaults as CONVERT([bit],(1)) and may write 18 as 18.0.
    text = re.sub(r"[()\[\]\s]", "", value).lower()
    text = re.sub(r"^convertbit,", "", text)
    return re.sub(r"^(\d+)\.0+$", r"\1", text)


# ---- columns
expected = {}
for t in model["tables"]:
    for c in t["columns"]:
        computed = c["computed"] is not None
        kind = "computed" if computed else c["type"].lower()
        expected[f'{t["name"]}.{c["name"]}'] = (kind, None if computed else c["nullable"], c["identity"], norm_default(c["default"]))

rows = query("""
SELECT t.name AS tbl, c.name AS col, ty.name AS type, c.max_length AS len, c.precision AS prec, c.scale AS scale,
       c.is_nullable AS nullable, c.is_identity AS ident, c.is_computed AS computed, d.definition AS def
FROM sys.tables t JOIN sys.columns c ON c.object_id = t.object_id
JOIN sys.types ty ON ty.user_type_id = c.user_type_id
LEFT JOIN sys.default_constraints d ON d.object_id = c.default_object_id
WHERE t.name <> '__EFMigrationsHistory'""")
actual = {}
for r in rows:
    name = r["type"]
    if name in ("nvarchar", "nchar"):
        name += "(max)" if r["len"] == -1 else f"({r['len'] // 2})"
    elif name in ("varchar", "char", "binary", "varbinary"):
        name += "(max)" if r["len"] == -1 else f"({r['len']})"
    elif name == "decimal":
        name += f"({r['prec']},{r['scale']})"
    elif name in ("datetime2", "datetimeoffset"):
        name += f"({r['scale']})"
    elif name == "timestamp":
        name = "rowversion"
    if r["computed"]:
        actual[f'{r["tbl"]}.{r["col"]}'] = ("computed", None, False, None)
    else:
        actual[f'{r["tbl"]}.{r["col"]}'] = (name, r["nullable"], r["ident"], norm_default(r["def"]))
compare("column", expected, actual)
column_count = len(actual)

# ---- primary keys, unique constraints and indexes
expected = {}
for t in model["tables"]:
    for k in t["keys"]:
        expected[f'{t["name"]}.{k["name"]}'] = (True, k["primary"], tuple(k["columns"]), (), False)
for i in model["indexes"]:
    expected[f'{i["table"]}.{i["name"]}'] = (i["unique"], False, tuple(i["columns"]), tuple(sorted(i["include"] or [])), bool(i["filter"]))
rows = query("""
SELECT t.name AS tbl, i.name AS idx, i.is_unique AS uniq, i.is_primary_key AS pk, i.has_filter AS filtered,
       c.name AS col, ic.is_included_column AS included, ic.key_ordinal AS ord, ic.index_column_id AS pos, ic.is_descending_key AS descending
FROM sys.tables t JOIN sys.indexes i ON i.object_id = t.object_id AND i.name IS NOT NULL
JOIN sys.index_columns ic ON ic.object_id = i.object_id AND ic.index_id = i.index_id
JOIN sys.columns c ON c.object_id = ic.object_id AND c.column_id = ic.column_id
WHERE t.name <> '__EFMigrationsHistory'""")
grouped = {}
for r in sorted(rows, key=lambda r: (r["tbl"], r["idx"], r["ord"], r["pos"])):
    entry = grouped.setdefault(f'{r["tbl"]}.{r["idx"]}', [r["uniq"], r["pk"], [], [], r["filtered"]])
    entry[3 if r["included"] else 2].append(r["col"] + (" DESC" if r["descending"] else ""))
actual = {k: (v[0], v[1], tuple(v[2]), tuple(sorted(v[3])), v[4]) for k, v in grouped.items()}
compare("key or index", expected, actual)
index_count = len(actual)

# ---- foreign keys
expected = {}
for t in model["tables"]:
    for f in t["fks"]:
        expected[f'{t["name"]}.{f["name"]}'] = (tuple(f["columns"]), f["refTable"], tuple(f["refColumns"]),
                                                f["onDelete"].lower() == "cascade")
rows = query("""
SELECT t.name AS tbl, fk.name AS fk, c.name AS col, rt.name AS reftbl, rc.name AS refcol,
       fk.delete_referential_action AS ondelete, k.constraint_column_id AS pos
FROM sys.foreign_keys fk JOIN sys.tables t ON t.object_id = fk.parent_object_id
JOIN sys.tables rt ON rt.object_id = fk.referenced_object_id
JOIN sys.foreign_key_columns k ON k.constraint_object_id = fk.object_id
JOIN sys.columns c ON c.object_id = k.parent_object_id AND c.column_id = k.parent_column_id
JOIN sys.columns rc ON rc.object_id = k.referenced_object_id AND rc.column_id = k.referenced_column_id""")
grouped = {}
for r in sorted(rows, key=lambda r: (r["tbl"], r["fk"], r["pos"])):
    entry = grouped.setdefault(f'{r["tbl"]}.{r["fk"]}', [[], r["reftbl"], [], r["ondelete"] == 1])
    entry[0].append(r["col"])
    entry[2].append(r["refcol"])
actual = {k: (tuple(v[0]), v[1], tuple(v[2]), v[3]) for k, v in grouped.items()}
compare("foreign key", expected, actual)
fk_count = len(actual)

# ---- check constraints (by name; SQL Server rewrites their text)
expected = {f'{t["name"]}.{c["name"]}': True for t in model["tables"] for c in t["checks"]}
rows = query("""SELECT t.name AS tbl, c.name AS ck, c.is_not_trusted AS untrusted, c.is_disabled AS disabled
FROM sys.check_constraints c JOIN sys.tables t ON t.object_id = c.parent_object_id""")
actual = {f'{r["tbl"]}.{r["ck"]}': not (r["untrusted"] or r["disabled"]) for r in rows}
compare("check constraint", expected, actual)
check_count = len(actual)

sequences = query("SELECT name, CAST(start_value AS int) AS start FROM sys.sequences")
compare("sequence", {"OrderNumberSequence": 1001, "InvoiceNumberSequence": 1}, {r["name"]: r["start"] for r in sequences})

tables = {r.split(".")[0] for r in (f'{t["name"]}.' for t in model["tables"])}
print(f"{database}: tables {len(tables)}, columns {column_count}, keys and indexes {index_count}, "
      f"foreign keys {fk_count}, checks {check_count}, sequences {len(sequences)}")
for p in problems:
    print("DIFF:", p)
print(f"differences: {len(problems)}")
sys.exit(1 if problems else 0)
