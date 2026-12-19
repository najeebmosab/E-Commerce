// Where the application under test listens. The defaults are the development ports; other ones let the
// suite run beside a development server that is left running.
export const API_PORT = Number(process.env.E2E_API_PORT ?? 7080);
export const WEB_PORT = Number(process.env.E2E_WEB_PORT ?? 4200);
export const API_ORIGIN = `https://localhost:${API_PORT}`;
// WebKit refuses a Secure cookie from http://localhost (Chromium and Firefox accept it), so its smoke run serves the
// application over HTTPS: E2E_WEB_HTTPS=1 (see playwright.browsers.config.ts).
export const WEB_HTTPS = process.env.E2E_WEB_HTTPS === '1';
export const WEB_ORIGIN = `${WEB_HTTPS ? 'https' : 'http'}://localhost:${WEB_PORT}`;
