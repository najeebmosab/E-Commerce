import { execFileSync } from 'node:child_process';

/**
 * The end-to-end tests have their own database. It is dropped and rebuilt for every run, so the name
 * is fixed here and never taken from configuration: nothing else can be dropped by mistake.
 */
export const E2E_DATABASE = 'ECommerce_Test_E2E';

// By default the local SQL Server with Windows authentication. A CI run (or any machine without Windows
// authentication) sets E2E_SQL_SERVER, E2E_SQL_USER and E2E_SQL_PASSWORD for SQL authentication, and
// E2E_SQLCMD for the sqlcmd program to use. The database name is still fixed above. start-api.mjs repeats this logic.
const SERVER = process.env.E2E_SQL_SERVER ?? 'localhost';
const SQL_USER = process.env.E2E_SQL_USER;
const SQL_PASSWORD = process.env.E2E_SQL_PASSWORD;
const credentials = SQL_USER ? `User Id=${SQL_USER};Password=${SQL_PASSWORD};` : 'Integrated Security=True;';
export const E2E_CONNECTION = `Server=${SERVER};Database=${E2E_DATABASE};${credentials}Encrypt=True;TrustServerCertificate=True`;
const authArguments = SQL_USER ? ['-U', SQL_USER, '-P', SQL_PASSWORD ?? ''] : ['-E'];

export function sql(query: string, database = E2E_DATABASE): void {
  execFileSync(
    process.env.E2E_SQLCMD ?? 'sqlcmd',
    ['-S', SERVER, ...authArguments, '-C', '-b', '-I', '-d', database, '-Q', query],
    { stdio: 'pipe' },
  );
}
