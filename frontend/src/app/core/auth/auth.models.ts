// Shapes from docs/api/openapi.yaml.
export type Role = 'Admin' | 'Customer';

export interface User {
  id: string;
  fullName: string;
  email: string;
  phone?: string | null;
  role: Role;
  language: string;
}

export interface AuthResult {
  accessToken: string;
  accessTokenExpiresAt: string;
  user: User;
}

export interface Registration {
  fullName: string;
  email: string;
  password: string;
  language: string;
}

/** ok: signed in. ended: there is no session. failed: could not tell (network or server trouble). */
export type RefreshOutcome = 'ok' | 'ended' | 'failed';
