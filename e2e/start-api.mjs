// Builds a fresh test database with one administrator, then runs the real API against it.
// Everything secret comes from the environment that playwright.config.ts generates for this run.
import { execFileSync, spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const database = 'ECommerce_Test_E2E';
const connection = process.env.ConnectionStrings__Default ?? '';
if (!connection.includes(`Database=${database};`)) {
  throw new Error(`Refusing to run: the connection string must point at ${database}.`);
}

const backend = fileURLToPath(new URL('../backend', import.meta.url));
const run = (command, args) => execFileSync(command, args, { cwd: backend, stdio: 'inherit' });

rmSync(process.env.Email__Folder, { recursive: true, force: true });
// The same server and authentication as database.ts (Windows authentication unless E2E_SQL_USER is set).
const sqlServer = process.env.E2E_SQL_SERVER ?? 'localhost';
const auth = process.env.E2E_SQL_USER ? ['-U', process.env.E2E_SQL_USER, '-P', process.env.E2E_SQL_PASSWORD ?? ''] : ['-E'];
run(process.env.E2E_SQLCMD ?? 'sqlcmd', [
  '-S', sqlServer, ...auth, '-C', '-b', '-d', 'master', '-Q',
  `IF DB_ID('${database}') IS NOT NULL BEGIN ALTER DATABASE [${database}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE [${database}]; END`,
]);
const configuration = process.env.E2E_CONFIGURATION ?? 'Debug';
run('dotnet', ['build', 'src/ECommerce.Api', '-c', configuration, '--disable-build-servers', '-v', 'q']);
run('dotnet', ['tool', 'restore']);
run('dotnet', [
  'ef', 'database', 'update', '--no-build', '--configuration', configuration,
  '--project', 'src/ECommerce.Infrastructure', '--startup-project', 'src/ECommerce.Api',
  '--connection', connection,
]);
// The launch profile would fix the port, so the address and environment are given directly.
process.env.ASPNETCORE_URLS = process.env.E2E_API_URL;
process.env.ASPNETCORE_ENVIRONMENT = 'Development';
const app = ['run', '--no-build', '-c', configuration, '--project', 'src/ECommerce.Api', '--no-launch-profile'];
run('dotnet', [...app, '--', 'seed-reference']);
run('dotnet', [...app, '--', 'seed-admin']);

const server = spawn('dotnet', app, { cwd: backend, stdio: 'inherit' });
server.on('exit', (code) => process.exit(code ?? 1));
