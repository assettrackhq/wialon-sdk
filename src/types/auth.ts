export interface WialonCredentials {
  username?: string;
  password?: string;
  token?: string;
}

export interface WialonLoginWithTokenPayload {
  token: string;
  fl?: number;
  operateAs?: string;
}

export interface WialonLoginWithCredentialsPayload {
  username: string;
  password: string;
  operateAs?: string;
}

export interface WialonAuthHashPayload {
  authHash: string;
  operateAs?: string;
}

export interface WialonUser {
  id: number;
  nm: string;
  cls?: number;
  prp?: Record<string, unknown>;
}

export interface WialonLoginResponse {
  eid?: string;
  /** Dedicated session id for GIS services (geocoding, rendering). Distinct from `eid`. */
  gis_sid?: string;
  user?: WialonUser;
  /**
   * Authorised user name (e.g. "demo-fleet"). A lean token/login returns this instead of `user`.
   * Not an auth hash — that one is minted by `core/create_auth_hash` and never appears here.
   */
  au?: string;
  /** The API host for this account's data center (e.g. "https://hst-api.wialon.eu"). */
  base_url?: string;
  tm?: number;
  host?: string;
  permissions?: Record<string, number>;
  error?: number;
}

export interface WialonAuthSession {
  sid: string;
  /** GIS session id (`gis_sid`). Required by GIS endpoints like `gis_geocode`; the main `sid`
   * is rejected with INVALID_SESSION there. */
  gisSid?: string;
  user?: WialonUser;
  serverTime?: number;
  host?: string;
  permissions?: Record<string, number>;
}
