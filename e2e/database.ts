import { execFileSync } from 'node:child_process';

/**
 * The end-to-end tests have their own database. It is dropped and rebuilt for every run, so the name
 * is fixed here and never taken from configuration: nothing else can be dropped by mistake.
 */
export const E2E_DATABASE = 'ECommerce_Test_E2E';
export const E2E_CONNECTION = `Server=localhost;Database=${E2E_DATABASE};Integrated Security=True;Encrypt=True;TrustServerCertificate=True`;

export function sql(query: string, database = E2E_DATABASE): void {
  execFileSync(
    'sqlcmd',
    ['-S', 'localhost', '-E', '-C', '-b', '-I', '-d', database, '-Q', query],
    { stdio: 'pipe' },
  );
}
