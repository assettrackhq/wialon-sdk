import { WialonSdkError } from "../errors/WialonSdkError";
import type {
  WialonRequestOptions,
  WialonSdkConfig,
} from "../types/common";
import { WIALON_ERROR_CODES } from "../types/common";
import type { WialonGeocodeResult, WialonGeocodeSession } from "../types/geofences";
import type { WialonFileResponse } from "../types/common";

const DEFAULT_TIMEOUT_MS = 30_000;
const DEFAULT_HOST = "https://hst-api.wialon.com";
const DEFAULT_GIS_HOST = "https://geocode-maps.wialon.com";

/**
 * Services whose result may be shared with an identical request already in flight. Reads only:
 * a second identical write is a second write and has to reach Wialon — `messages/delete_message`
 * deletes by index, so "delete index 0 twice" removes two messages, not one.
 *
 * `core/batch` is deliberately absent: it carries whatever calls the caller packed into it.
 * A caller who knows a particular request is idempotent can still pass `dedupe: true`.
 */
const DEDUPABLE_SERVICES = new Set([
  "core/get_account_data",
  "core/get_hw_types",
  "core/search_item",
  "core/search_items",
  "events/load",
  "file/list",
  "messages/load_interval",
  "resource/get_driver_bindings",
  "resource/get_unit_drivers",
  "unit/calc_last",
]);

/**
 * Wialon's geocoder does not live on the API host. It is served by the GIS host with the account's
 * API host embedded in the path — `https://geocode-maps.wialon.com/hst-api.wialon.eu/gis_geocode` —
 * and posting to `<apiHost>/gis_geocode` instead is rejected as INVALID_SESSION.
 */
function buildGeocodeUrl(gisHost: string, apiHost: string): string {
  const hostname = apiHost.replace(/^https?:\/\//, "");
  return `${gisHost.replace(/\/+$/, "")}/${hostname}/gis_geocode`;
}

/**
 * Turns whatever `fetch` rejected with into the error the caller should see.
 *
 * A cancelled request is not a failed one: React Query drops a query that rejects with an
 * `AbortError` and retries one that rejects with anything else, so wrapping the abort in a
 * "network error" turned every cancellation into a retry and a logged failure. The timeout below
 * aborts with a `TimeoutError`, which is a real failure and stays wrapped — with the original
 * as `cause`.
 */
function normalizeRequestError(error: unknown, service: string): unknown {
  if (error instanceof WialonSdkError) return error;
  if (error instanceof Error && error.name === "AbortError") return error;
  return WialonSdkError.fromNetworkError(service, error);
}

/** `attachment; filename="Mileage.pdf"` — quoted or not, and absent more often than not. */
function fileNameFromDisposition(header: string | null): string | null {
  if (!header) return null;
  const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(header);
  return match?.[1] ? decodeURIComponent(match[1].trim()) : null;
}

export class WialonTransport {
  private readonly apiUrl: string;
  private readonly geocodeUrl: string;
  private readonly fetchImpl: typeof fetch;
  private readonly timeoutMs: number;
  private readonly pending = new Map<string, Promise<unknown>>();

  constructor(config: WialonSdkConfig = {}) {
    const host = (config.host ?? DEFAULT_HOST).replace(/\/+$/, "");
    this.apiUrl = config.apiUrl ?? `${host}/wialon/ajax.html`;
    this.geocodeUrl =
      config.geocodeUrl ?? buildGeocodeUrl(config.gisHost ?? DEFAULT_GIS_HOST, host);
    // Bound on purpose: `this.fetchImpl(...)` is a method call, so an unbound global `fetch`
    // would run with the transport as its `this` and a browser rejects that outright
    // ("Illegal invocation"). Node is laxer, which is what let this hide.
    this.fetchImpl = config.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  }

  /**
   * Every request gets a timeout signal so a hung upstream can never leave a promise (and its
   * dedupe entry in `pending`) stuck forever. A caller-provided signal is linked in, so either
   * source can abort the fetch.
   */
  private linkTimeoutSignal(external?: AbortSignal): { signal: AbortSignal; release: () => void } {
    const controller = new AbortController();
    const timer = setTimeout(
      () => controller.abort(new DOMException("Request timed out.", "TimeoutError")),
      this.timeoutMs
    );
    const onExternalAbort = () => controller.abort(external?.reason);
    if (external) {
      if (external.aborted) controller.abort(external.reason);
      else external.addEventListener("abort", onExternalAbort, { once: true });
    }
    return {
      signal: controller.signal,
      release: () => {
        clearTimeout(timer);
        external?.removeEventListener("abort", onExternalAbort);
      },
    };
  }

  async call<TResponse>(
    service: string,
    params: object | unknown[] = {},
    options: WialonRequestOptions = {}
  ): Promise<TResponse> {
    // Serialized once and handed to the request: `core/batch` payloads run to tens of kilobytes,
    // and this used to be stringified twice — once for a dedupe key most calls never use.
    const serializedParams = JSON.stringify(params);
    const shouldDedupe =
      (options.dedupe ?? DEDUPABLE_SERVICES.has(service)) && !options.signal;

    if (!shouldDedupe) return this.executeCall<TResponse>(service, serializedParams, options);

    const key = `${service}\u0000${serializedParams}\u0000${options.sid ?? ""}`;
    const active = this.pending.get(key);
    if (active) return active as Promise<TResponse>;

    const request = this.executeCall<TResponse>(service, serializedParams, options);
    this.pending.set(key, request);

    try {
      return await request;
    } finally {
      this.pending.delete(key);
    }
  }

  async geocode(
    coords: Array<{ lat: number; lng: number }>,
    session: WialonGeocodeSession,
    flags = "1255211008",
    signal?: AbortSignal
  ): Promise<WialonGeocodeResult[]> {
    try {
      const payload = coords.map((item) => ({ lat: item.lat, lon: item.lng }));
      // Send coordinates in the POST body rather than the URL. Large batches
      // would otherwise produce a multi-kilobyte query string and trip HTTP 431
      // (request header fields too large) on dev proxies and gateways.
      const body = new URLSearchParams({
        coords: JSON.stringify(payload),
        flags,
        sid: session.sid,
      });
      // gis_geocode authenticates with the GIS session alongside the main one, and takes the
      // user id; the main sid on its own is rejected as INVALID_SESSION.
      if (session.gisSid) body.set("gis_sid", session.gisSid);
      if (session.uid) body.set("uid", String(session.uid));

      const { signal: linkedSignal, release } = this.linkTimeoutSignal(signal);
      try {
        const response = await this.fetchImpl(this.geocodeUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded",
            Accept: "application/json",
          },
          body,
          signal: linkedSignal,
        });

        if (!response.ok) {
          throw WialonSdkError.fromHttpStatus(response.status, "gis_geocode");
        }

        // Wialon reports geocoding failures as HTTP 200 with an `{ error: N }` body, so the
        // result has to be checked before it is handed back as an array.
        const data = (await response.json()) as unknown;
        if (Array.isArray(data)) return data as WialonGeocodeResult[];

        const error = (data as { error?: unknown } | null)?.error;
        if (typeof error === "number" && error !== 0) {
          // "No data" is not a failure: an empty array lines up positionally with the requested
          // coordinates, so every point falls back the same way an unresolved address would.
          if (error === WIALON_ERROR_CODES.NO_DATA_FOR_INTERVAL) return [];
          throw WialonSdkError.fromCode(error, "gis_geocode");
        }

        throw new WialonSdkError(
          'Wialon service "gis_geocode" returned a non-array result.',
          { code: WIALON_ERROR_CODES.INVALID_RESULT, service: "gis_geocode" }
        );
      } finally {
        release();
      }
    } catch (error) {
      throw normalizeRequestError(error, "gis_geocode");
    }
  }

  /**
   * A call whose answer is a file rather than JSON. Wialon exports a rendered
   * report this way: the same `ajax.html` endpoint and the same form body, but
   * the response body is the document itself.
   *
   * A failure still comes back as JSON at HTTP 200, so the content type is
   * checked before the bytes are handed on — otherwise an `{"error":4}` is
   * saved as a PDF that no reader can open.
   */
  async callForFile(
    service: string,
    params: object | unknown[] = {},
    options: WialonRequestOptions = {}
  ): Promise<WialonFileResponse> {
    const body = new URLSearchParams({
      svc: service,
      params: JSON.stringify(params),
    });
    if (options.sid) body.set("sid", options.sid);

    const { signal, release } = this.linkTimeoutSignal(options.signal);
    try {
      const response = await this.fetchImpl(this.apiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body,
        signal,
      });

      if (!response.ok) {
        throw WialonSdkError.fromHttpStatus(response.status, service);
      }

      const contentType = response.headers.get("content-type") ?? "";
      const bytes = await response.arrayBuffer();

      if (contentType.includes("json")) {
        const text = new TextDecoder().decode(bytes);
        let error: unknown;
        try {
          error = (JSON.parse(text) as { error?: unknown }).error;
        } catch {
          error = undefined;
        }
        if (typeof error === "number" && error !== 0) {
          throw WialonSdkError.fromCode(error, service);
        }
        throw new WialonSdkError(
          `Wialon service "${service}" answered with JSON where a file was expected.`,
          { code: WIALON_ERROR_CODES.INVALID_RESULT, service }
        );
      }

      return {
        bytes,
        contentType:
          contentType.split(";")[0]?.trim() || "application/octet-stream",
        fileName: fileNameFromDisposition(
          response.headers.get("content-disposition")
        ),
      };
    } catch (error) {
      throw normalizeRequestError(error, service);
    } finally {
      release();
    }
  }

  private async executeCall<TResponse>(
    service: string,
    serializedParams: string,
    options: WialonRequestOptions = {}
  ): Promise<TResponse> {
    const body = new URLSearchParams({
      svc: service,
      params: serializedParams,
    });

    if (options.sid) body.set("sid", options.sid);

    const { signal, release } = this.linkTimeoutSignal(options.signal);
    try {
      const response = await this.fetchImpl(this.apiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body,
        signal,
      });

      if (!response.ok) {
        throw WialonSdkError.fromHttpStatus(response.status, service);
      }

      const data = (await response.json()) as { error?: number };
      if (typeof data.error === "number" && data.error !== 0) {
        throw WialonSdkError.fromCode(data.error, service);
      }

      return data as TResponse;
    } catch (error) {
      throw normalizeRequestError(error, service);
    } finally {
      release();
    }
  }
}
