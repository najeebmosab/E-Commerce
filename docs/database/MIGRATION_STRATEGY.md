# Migration Strategy

EF Core 10, code first. Entity configurations in `ECommerce.Infrastructure/Persistence/Configurations`, one file per aggregate. [schema.sql](schema.sql) is the target the migrations must reproduce.

## Mapping the non-obvious parts

| Schema feature | EF Core |
|---|---|
| Identity with `Guid` keys | `IdentityDbContext<ApplicationUser, IdentityRole<Guid>, Guid>`; schema version `Version2` (no passkey table) |
| Unique e-mail, one role per user | `HasIndex(...).IsUnique()` added on Identity entities |
| Sequences | `HasSequence<int>("OrderNumberSequence").StartsAt(1001)` |
| Check constraints | `ToTable(t => t.HasCheckConstraint(name, sql))` |
| Filtered indexes | `HasIndex(...).HasFilter(sql)` |
| `rowversion` | `IsRowVersion()` |
| Case-insensitive `Sku`, `Code` | `UseCollation("Latin1_General_100_CI_AS")` |
| Computed `ParentLevel` | `HasComputedColumnSql(sql, stored: true)` |
| Composite foreign keys | `HasAlternateKey` + `HasPrincipalKey` |
| Category parent key on a computed column | EF may not model a foreign key over `ParentLevel`; if so, the migration adds `FK_Categories_Parent` with raw SQL |
| Moving a category between levels | `Level` is part of an alternate key, which EF's change tracker will not modify; the move uses `ExecuteUpdateAsync` |
| Enums as strings | `HasConversion<string>().HasMaxLength(n).IsUnicode(false)` |
| Money | `HasPrecision(18, 2)`; tax rate `HasPrecision(5, 2)` |
| UTC | A value converter marks `DateTime` values as UTC |
| Delete behaviour | `DeleteBehavior.NoAction` by default; `Cascade` only where `schema.sql` says |

## Workflow

1. One migration per coherent change, named for what it does.
2. Review the generated SQL (`dotnet ef migrations script --idempotent`) before committing. A migration that drops or narrows a column needs an explicit data step.
3. A migration that has been shared is never edited; add another.
4. **Parity check (Stage 01):** apply the first migrations to a scratch database, script it, and compare tables, columns, constraints and indexes with `schema.sql`. Where they differ on purpose, update `schema.sql` in the same commit.
5. Integration tests create their database from the migrations, never with `EnsureCreated`.

## Applying

| Environment | How |
|---|---|
| Development | `dotnet ef database update`, run by the developer |
| Tests | By the test fixture, into a throwaway database |
| Demo (Phase 06, needs approval) | Reviewed idempotent script, run with a migration login before the new version starts |

The application does **not** migrate on startup, and its runtime login has no schema permissions.

`READ_COMMITTED_SNAPSHOT ON` is set when the database is created (it needs exclusive access) and is checked at startup.

Rollback is a new migration that reverses the change; for a destructive change, restore the backup taken before it.

## Tooling

`dotnet-ef` is pinned in a local tool manifest, so the global tool on the machine is not relied on.
