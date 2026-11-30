import type {
  WialonAuthHashPayload,
  WialonAuthSession,
  WialonLoginWithCredentialsPayload,
  WialonLoginWithTokenPayload,
  WialonLoginResponse,
} from "../types/auth";
import { WialonSdkError } from "../errors/WialonSdkError";
import { WialonService } from "../core/WialonService";

function requireSessionId(response: WialonLoginResponse): string {
  if (typeof response.eid !== "string" || response.eid.length === 0) {
    throw new WialonSdkError("Wialon login did not return a session id.", {
      code: 3,
    });
  }

  return response.eid;
}

function toSession(response: WialonLoginResponse): WialonAuthSession {
  const sid = requireSessionId(response);
  // A lean token/login (fl:1) returns no nested `user` object — the authorised user NAME comes back
  // in `au` (e.g. "demo-fleet"). Derive the user from it so the connected user's name is available;
  // its id isn't in this response (0 as a placeholder — callers enrich it from the live session).
  const user =
    response.user ?? (response.au ? { id: 0, nm: response.au } : undefined);
  return {
    sid,
    // GIS endpoints (geocoding) require this separate session id, not `eid`.
    ...(response.gis_sid ? { gisSid: response.gis_sid } : {}),
    ...(user ? { user } : {}),
    // Prefer the account's data-center API host (base_url) over the raw connection host (an IP).
    ...(response.base_url ? { host: response.base_url } : response.host ? { host: response.host } : {}),
    ...(typeof response.tm === "number" ? { serverTime: response.tm } : {}),
    ...(response.permissions ? { permissions: response.permissions } : {}),
  };
}

export class AuthService extends WialonService {
  /** Adopt a freshly-authenticated session: store the main and GIS session ids and the user id. */
  private adoptSession(session: WialonAuthSession): WialonAuthSession {
    this.setSessionId(session.sid);
    this.setGisSessionId(session.gisSid ?? null);
    // A lean token/login carries no user object, and the `au` fallback above uses 0 as a
    // placeholder id — either way there is nothing to send as `uid`.
    this.setUserId(session.user?.id || null);
    return session;
  }

  /**
   * Starts a Wialon session from a long-lived token.
   *
   * Payload: `token`, optional `fl` flags, optional `operateAs` user.
   * Returns: session object with `sid`, user info, auth hash and host metadata.
   *
   * @example
   * const session = await sdk.auth.loginWithToken({ token: process.env.WIALON_TOKEN! });
   */
  async loginWithToken(payload: WialonLoginWithTokenPayload): Promise<WialonAuthSession> {
    const response = await this.callWithoutSession<WialonLoginResponse>("token/login", {
      token: payload.token,
      fl: payload.fl ?? 1,
      ...(payload.operateAs ? { operateAs: payload.operateAs } : {}),
    });
    return this.adoptSession(toSession(response));
  }

  /**
   * Starts a Wialon session from username and password.
   *
   * Payload: `username`, `password`, optional `operateAs`.
   * Returns: session object with `sid` and authenticated user metadata.
   *
   * @example
   * const session = await sdk.auth.loginWithCredentials({
   *   username: "dispatcher@example.com",
   *   password: "secret",
   * });
   */
  async loginWithCredentials(payload: WialonLoginWithCredentialsPayload): Promise<WialonAuthSession> {
    const response = await this.callWithoutSession<WialonLoginResponse>("core/login", {
      user: payload.username,
      password: payload.password,
      ...(payload.operateAs ? { operateAs: payload.operateAs } : {}),
    });
    return this.adoptSession(toSession(response));
  }

  /**
   * Starts a Wialon session from an auth hash.
   *
   * Payload: `authHash`, optional subordinate `operateAs`.
   * Returns: session object with a fresh `sid`.
   *
   * @example
   * const session = await sdk.auth.loginWithAuthHash({ authHash: "..." });
   */
  async loginWithAuthHash(payload: WialonAuthHashPayload): Promise<WialonAuthSession> {
    const response = await this.callWithoutSession<WialonLoginResponse>("core/use_auth_hash", {
      authHash: payload.authHash,
      ...(payload.operateAs ? { operateAs: payload.operateAs } : {}),
    });
    return this.adoptSession(toSession(response));
  }

  /**
   * Adopts an externally obtained Wialon session id.
   *
   * Payload: existing `sid` from embed flow, SSO bridge or another backend.
   * Returns: the same `sid` for convenient chaining.
   *
   * @example
   * sdk.auth.useSession("session-id-from-parent-app");
   */
  useSession(sid: string): string {
    this.setSessionId(sid);
    return sid;
  }

  /**
   * Closes the active Wialon session through `core/logout`.
   *
   * Payload: none.
   * Returns: `void`. The local SDK session is cleared even if the remote logout fails.
   *
   * @example
   * await sdk.auth.logout();
   */
  async logout(): Promise<void> {
    const sid = this.runtime.getSessionId();
    try {
      if (sid) {
        await this.callWithoutSession("core/logout", {}, { sid, dedupe: false });
      }
    } finally {
      // Every piece of the session goes, not just the main id. A surviving gis_sid and uid are
      // the previous account's: the next geocode would send one user's id under another user's
      // session, and a failed logout would leave them behind forever.
      this.setSessionId(null);
      this.setGisSessionId(null);
      this.setUserId(null);
    }
  }
}
