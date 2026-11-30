const ERROR_MESSAGES: Record<number, string> = {
  1: "Invalid session.",
  2: "Invalid service name.",
  3: "Invalid service result.",
  4: "Invalid input payload.",
  5: "Wialon failed to perform the request.",
  6: "Unknown Wialon error.",
  7: "Access denied.",
  8: "Invalid user name or password.",
  9: "Authorization server is unavailable.",
  10: "Reached the concurrent request limit.",
  11: "Password reset required.",
  1001: "Billing error.",
  1002: "No messages available.",
  1003: "No data for the selected interval.",
  1004: "Device is blocked.",
  [-1]: "Network error.",
};

export interface WialonSdkErrorOptions {
  /**
   * A Wialon error code — `WIALON_ERROR_CODES` names the documented ones — or `-1` for a
   * failure below Wialon: a network error, or an HTTP status. Left wide on purpose: Wialon returns
   * codes this package has not seen, and narrowing here would force a cast at every call site.
   */
  code?: number;
  service?: string;
  status?: number;
  cause?: unknown;
}

export class WialonSdkError extends Error {
  readonly code: number | undefined;
  readonly service: string | undefined;
  readonly status: number | undefined;

  constructor(message: string, options: WialonSdkErrorOptions = {}) {
    super(message, options.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = "WialonSdkError";
    this.code = options.code;
    this.service = options.service;
    this.status = options.status;
  }

  static fromCode(code: number, service: string): WialonSdkError {
    const description = ERROR_MESSAGES[code] ?? "Unknown Wialon error.";
    return new WialonSdkError(`${description} Service: ${service}.`, {
      code,
      service,
    });
  }

  /**
   * An HTTP failure is a transport failure, so it carries the same `code` as a network error and
   * keeps the status for the detail. Before this it was the one error shape with no code at all,
   * which meant every consumer checking `code` had to special-case it.
   */
  static fromHttpStatus(status: number, service: string): WialonSdkError {
    return new WialonSdkError(
      `HTTP ${status} while calling Wialon service "${service}".`,
      { code: -1, service, status }
    );
  }

  static fromNetworkError(service: string, cause: unknown): WialonSdkError {
    return new WialonSdkError(
      `Network error while calling Wialon service "${service}".`,
      { code: -1, service, cause }
    );
  }
}
