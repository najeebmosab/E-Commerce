# Design check for schema.sql. Reads the file only; never connects to a database.
# 1. Parses the script with Microsoft's T-SQL parser (ScriptDom, SQL Server 2022 grammar).
# 2. Checks that every foreign key and index refers to real tables and columns, that
#    foreign keys target a primary key or unique constraint with matching types,
#    and that constraint names are unique.
# 3. With -Dump <file>, writes the parsed model as JSON for the data dictionary generator.
param([string]$Dump)

$ErrorActionPreference = 'Stop'
$schema = Join-Path $PSScriptRoot '..\schema.sql'
$dll = Get-ChildItem 'C:\Program Files\Microsoft Visual Studio' -Recurse -Filter 'Microsoft.SqlServer.TransactSql.ScriptDom.dll' -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $dll) { throw 'ScriptDom was not found (it ships with Visual Studio).' }
Add-Type -Path $dll.FullName

$parser = [Microsoft.SqlServer.TransactSql.ScriptDom.TSql160Parser]::new($true)
$errors = $null
$reader = [System.IO.StringReader]::new((Get-Content $schema -Raw))
$tree = $parser.Parse($reader, [ref]$errors)
if ($errors.Count) {
    $errors | ForEach-Object { "line $($_.Line), column $($_.Column): $($_.Message)" }
    throw "$($errors.Count) syntax error(s)."
}

function Get-Text($node) {
    if ($null -eq $node) { return $null }
    -join ($node.ScriptTokenStream[$node.FirstTokenIndex..$node.LastTokenIndex] | ForEach-Object Text)
}
function Get-Name($identifier) { $identifier.Value }

$tables = [ordered]@{}
$indexes = @()
$names = @()
$statements = $tree.Batches | ForEach-Object { $_.Statements }

foreach ($s in $statements | Where-Object { $_.GetType().Name -eq 'CreateTableStatement' }) {
    $t = [ordered]@{ name = $s.SchemaObjectName.BaseIdentifier.Value; columns = @(); keys = @(); fks = @(); checks = @() }
    $constraints = @()
    foreach ($c in $s.Definition.ColumnDefinitions) {
        $col = [ordered]@{
            name     = $c.ColumnIdentifier.Value
            type     = if ($c.DataType) { (Get-Text $c.DataType) } else { 'computed' }
            nullable = $true
            identity = $null -ne $c.IdentityOptions
            default  = if ($c.DefaultConstraint) { Get-Text $c.DefaultConstraint.Expression } else { $null }
            computed = if ($c.ComputedColumnExpression) { Get-Text $c.ComputedColumnExpression } else { $null }
        }
        if ($c.DefaultConstraint -and $c.DefaultConstraint.ConstraintIdentifier) { $names += $c.DefaultConstraint.ConstraintIdentifier.Value }
        foreach ($k in $c.Constraints) {
            if ($k.GetType().Name -eq 'NullableConstraintDefinition') { $col.nullable = $k.Nullable }
            else {
                if ($k.GetType().Name -eq 'UniqueConstraintDefinition' -and $k.IsPrimaryKey) { $col.nullable = $false }
                $constraints += , @($k, $col.name)
            }
        }
        $t.columns += $col
    }
    foreach ($k in $s.Definition.TableConstraints) { $constraints += , @($k, $null) }

    foreach ($pair in $constraints) {
        $k = $pair[0]; $own = $pair[1]
        $kn = if ($k.ConstraintIdentifier) { $k.ConstraintIdentifier.Value } else { $null }
        if ($kn) { $names += $kn }
        switch ($k.GetType().Name) {
            'UniqueConstraintDefinition' {
                $cols = @(if ($k.Columns.Count) { $k.Columns | ForEach-Object { $_.Column.MultiPartIdentifier.Identifiers[-1].Value } } else { $own })
                $t.keys += [ordered]@{ name = $kn; primary = [bool]$k.IsPrimaryKey; columns = $cols }
            }
            'ForeignKeyConstraintDefinition' {
                $cols = @(if ($k.Columns.Count) { $k.Columns | ForEach-Object { $_.Value } } else { $own })
                $t.fks += [ordered]@{
                    name = $kn; columns = $cols
                    refTable = $k.ReferenceTableName.BaseIdentifier.Value
                    refColumns = @($k.ReferencedTableColumns | ForEach-Object { $_.Value })
                    onDelete = "$($k.DeleteAction)"
                }
            }
            'CheckConstraintDefinition' {
                $t.checks += [ordered]@{ name = $kn; expression = ((Get-Text $k.CheckCondition) -replace '\s+', ' ') }
            }
        }
    }
    $tables[$t.name] = $t
}

foreach ($s in $statements | Where-Object { $_.GetType().Name -eq 'CreateIndexStatement' }) {
    $ix = [ordered]@{
        name = $s.Name.Value; table = $s.OnName.BaseIdentifier.Value; unique = [bool]$s.Unique
        columns = @($s.Columns | ForEach-Object { $n = $_.Column.MultiPartIdentifier.Identifiers[-1].Value; if ("$($_.SortOrder)" -eq 'Descending') { "$n DESC" } else { $n } })
        include = @($s.IncludeColumns | ForEach-Object { $_.MultiPartIdentifier.Identifiers[-1].Value })
        filter = if ($s.FilterPredicate) { (Get-Text $s.FilterPredicate) -replace '\s+', ' ' } else { $null }
    }
    $indexes += $ix; $names += $ix.name
}

$problems = @()
function Find-Column($tableName, $columnName) {
    $tables[$tableName].columns | Where-Object { $_.name -eq $columnName.Trim('[', ']') } | Select-Object -First 1
}
foreach ($t in $tables.Values) {
    if (-not ($t.keys | Where-Object primary)) { $problems += "$($t.name): no primary key" }
    foreach ($k in $t.keys) { foreach ($c in $k.columns) { if (-not (Find-Column $t.name $c)) { $problems += "$($t.name): key column $c missing" } } }
    foreach ($f in $t.fks) {
        if (-not $tables.Contains($f.refTable)) { $problems += "$($f.name): table $($f.refTable) missing"; continue }
        if ($f.columns.Count -ne $f.refColumns.Count) { $problems += "$($f.name): column count differs"; continue }
        for ($i = 0; $i -lt $f.columns.Count; $i++) {
            $a = Find-Column $t.name $f.columns[$i]; $b = Find-Column $f.refTable $f.refColumns[$i]
            if (-not $a -or -not $b) { $problems += "$($f.name): column $($f.columns[$i]) -> $($f.refColumns[$i]) missing"; continue }
            $at = if ($a.computed) { if ($a.computed -match 'AS\s+(\w+)\)') { $Matches[1] } } else { $a.type }
            if ($at -and $at -ne $b.type) { $problems += "$($f.name): type $at does not match $($b.type)" }
        }
        $target = ($f.refColumns | Sort-Object) -join ','
        $sets = @($tables[$f.refTable].keys | ForEach-Object { ($_.columns | Sort-Object) -join ',' })
        $sets += @($indexes | Where-Object { $_.table -eq $f.refTable -and $_.unique -and -not $_.filter } | ForEach-Object { ($_.columns | Sort-Object) -join ',' })
        if ($sets -notcontains $target) { $problems += "$($f.name): ($target) is not unique in $($f.refTable)" }
    }
}
foreach ($ix in $indexes) {
    if (-not $tables.Contains($ix.table)) { $problems += "$($ix.name): table $($ix.table) missing"; continue }
    foreach ($c in @($ix.columns) + @($ix.include)) {
        if ($c -and -not (Find-Column $ix.table ($c -replace ' DESC$', ''))) { $problems += "$($ix.name): column $c missing" }
    }
}
$names | Group-Object | Where-Object Count -gt 1 | ForEach-Object { $problems += "duplicate name $($_.Name)" }

$fkCount = ($tables.Values | ForEach-Object { $_.fks.Count } | Measure-Object -Sum).Sum
$ckCount = ($tables.Values | ForEach-Object { $_.checks.Count } | Measure-Object -Sum).Sum
$uqCount = ($tables.Values | ForEach-Object { @($_.keys | Where-Object { -not $_.primary }).Count } | Measure-Object -Sum).Sum
"Syntax errors: 0"
"Tables: $($tables.Count)  (Identity: $(@($tables.Keys | Where-Object { $_ -like 'AspNet*' }).Count))"
"Foreign keys: $fkCount  Check constraints: $ckCount  Unique constraints: $uqCount  Indexes: $($indexes.Count) (unique: $(@($indexes | Where-Object unique).Count))"
"Reference problems: $($problems.Count)"
$problems

if ($Dump) {
    [ordered]@{ tables = @($tables.Values); indexes = $indexes } | ConvertTo-Json -Depth 8 | Set-Content -Path $Dump -Encoding utf8NoBOM
}
if ($problems.Count) { exit 1 }
