// Where the application under test listens. The defaults are the development ports; other ones let the
// suite run beside a development server that is left running.
export const API_PORT = Number(process.env.E2E_API_PORT ?? 7080);
export const WEB_PORT = Number(process.env.E2E_WEB_PORT ?? 4200);
export const API_ORIGIN = `https://localhost:${API_PORT}`;
export const WEB_ORIGIN = `http://localhost:${WEB_PORT}`;
