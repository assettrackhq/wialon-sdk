import { WialonSdkError } from "../errors/WialonSdkError";
import type { WialonRequestOptions } from "../types/common";
import { WialonTransport } from "./WialonTransport";

export interface WialonSessionRuntime {
  getSessionId(): string | null;
  setSessionId(sessionId: string | null): void;
  /** GIS session id (`gis_sid`), stored alongside the main session id and used by GIS
   * endpoints like `gis_geocode`. */
  getGisSessionId(): string | null;
  setGisSessionId(gisSessionId: string | null): void;
  /** Authenticated user id, when the login response carried one. `gis_geocode` takes it as `uid`. */
  getUserId?(): number | null;
  setUserId?(userId: number | null): void;
}

export abstract class WialonService {
  constructor(
    protected readonly transport: WialonTransport,
    protected readonly runtime: WialonSessionRuntime
  ) {}

  protected requireSessionId(): string {
    const sid = this.runtime.getSessionId();
    if (!sid) {
      throw new WialonSdkError("Wialon session is missing.", { code: 1 });
    }
    return sid;
  }

  protected call<TResponse>(
    service: string,
    params: object | unknown[] = {},
    options: Omit<WialonRequestOptions, "sid"> = {}
  ): Promise<TResponse> {
    return this.transport.call<TResponse>(service, params, {
      ...options,
      sid: this.requireSessionId(),
    });
  }

  protected callWithoutSession<TResponse>(
    service: string,
    params: object | unknown[] = {},
    options: WialonRequestOptions = {}
  ): Promise<TResponse> {
    return this.transport.call<TResponse>(service, params, options);
  }

  protected setSessionId(sessionId: string | null): void {
    this.runtime.setSessionId(sessionId);
  }

  protected setGisSessionId(gisSessionId: string | null): void {
    this.runtime.setGisSessionId(gisSessionId);
  }

  protected setUserId(userId: number | null): void {
    this.runtime.setUserId?.(userId);
  }
}
