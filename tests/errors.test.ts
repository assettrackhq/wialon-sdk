import { describe, expect, it, vi } from "vitest";
import { WialonSdk } from "../src";
import { WialonSdkError } from "../src/errors/WialonSdkError";

describe("WialonSdkError", () => {
  describe("fromCode()", () => {
    it("creates error with correct message for INVALID_SESSION", () => {
      const error = WialonSdkError.fromCode(1, "core/login");

      expect(error.message).toContain("Invalid session");
      expect(error.code).toBe(1);
      expect(error.service).toBe("core/login");
    });

    it("creates error with correct message for INVALID_SERVICE", () => {
      const error = WialonSdkError.fromCode(2, "unknown_service");

      expect(error.message).toContain("Invalid service name");
      expect(error.code).toBe(2);
    });

    it("creates error with correct message for ACCESS_DENIED", () => {
      const error = WialonSdkError.fromCode(7, "resource/bind_unit_driver");

      expect(error.message).toContain("Access denied");
      expect(error.code).toBe(7);
    });

    it("creates error with correct message for INVALID_USER_NAME_OR_PASSWORD", () => {
      const error = WialonSdkError.fromCode(8, "core/login");

      expect(error.message).toContain("Invalid user name or password");
      expect(error.code).toBe(8);
    });

    it("creates error with correct message for CONCURRENT_REQUEST_LIMIT", () => {
      const error = WialonSdkError.fromCode(10, "core/search_items");

      expect(error.message).toContain("concurrent request limit");
      expect(error.code).toBe(10);
    });

    it("creates error with correct message for BILLING_ERROR", () => {
      const error = WialonSdkError.fromCode(1001, "billing_service");

      expect(error.message).toContain("Billing error");
      expect(error.code).toBe(1001);
    });

    it("creates error with correct message for NO_MESSAGES", () => {
      const error = WialonSdkError.fromCode(1002, "events/load");

      expect(error.message).toContain("No messages available");
      expect(error.code).toBe(1002);
    });

    it("creates error with correct message for NO_DATA_FOR_INTERVAL", () => {
      const error = WialonSdkError.fromCode(1003, "events/load");

      expect(error.message).toContain("No data for the selected interval");
      expect(error.code).toBe(1003);
    });

    it("returns 'Unknown Wialon error' for unknown codes", () => {
      const error = WialonSdkError.fromCode(9999, "test_service");

      expect(error.message).toContain("Unknown Wialon error");
      expect(error.code).toBe(9999);
    });
  });

  describe("fromHttpStatus()", () => {
    it("creates error for HTTP 500", () => {
      const error = WialonSdkError.fromHttpStatus(500, "core/search_items");

      expect(error.message).toContain("HTTP 500");
      expect(error.message).toContain("core/search_items");
      expect(error.status).toBe(500);
      expect(error.service).toBe("core/search_items");
    });

    it("creates error for HTTP 404", () => {
      const error = WialonSdkError.fromHttpStatus(404, "unknown");

      expect(error.message).toContain("HTTP 404");
      expect(error.status).toBe(404);
    });

    it("creates error for HTTP 0 (network failure)", () => {
      const error = WialonSdkError.fromHttpStatus(0, "core/login");

      expect(error.message).toContain("HTTP 0");
      expect(error.status).toBe(0);
    });
  });

  describe("fromNetworkError()", () => {
    it("creates error with code -1 for network failures", () => {
      const cause = new TypeError("Failed to fetch");
      const error = WialonSdkError.fromNetworkError("core/login", cause);

      expect(error.message).toContain("Network error");
      expect(error.message).toContain("core/login");
      expect(error.code).toBe(-1);
      expect(error.cause).toBe(cause);
    });

    it("includes cause in error", () => {
      const cause = new Error("Connection timeout");
      const error = WialonSdkError.fromNetworkError("svc", cause);

      expect(error.cause).toBe(cause);
    });
  });

  describe("constructor", () => {
    it("creates error with all properties", () => {
      const cause = new Error("original");
      const error = new WialonSdkError("Custom message", {
        code: 5,
        service: "test_service",
        status: 400,
        cause,
      });

      expect(error.name).toBe("WialonSdkError");
      expect(error.message).toBe("Custom message");
      expect(error.code).toBe(5);
      expect(error.service).toBe("test_service");
      expect(error.status).toBe(400);
      expect(error.cause).toBe(cause);
    });

    it("creates error without options", () => {
      const error = new WialonSdkError("Test error");

      expect(error.message).toBe("Test error");
      expect(error.code).toBeUndefined();
      expect(error.service).toBeUndefined();
      expect(error.status).toBeUndefined();
    });

    it("extends Error", () => {
      const error = new WialonSdkError("Test");

      expect(error).toBeInstanceOf(Error);
      expect(error).toBeInstanceOf(WialonSdkError);
    });
  });

  describe("transport error handling", () => {
    it("throws WialonSdkError on Wialon API error response", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ error: 7 }), { status: 200 })
      );
      const sdk = new WialonSdk({ fetch: fetchMock as typeof fetch });
      sdk.auth.useSession("sid-123");

      await expect(sdk.core.call("test")).rejects.toThrow(WialonSdkError);
    });

    it("throws WialonSdkError on HTTP error", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response("Internal Server Error", { status: 500 })
      );
      const sdk = new WialonSdk({ fetch: fetchMock as typeof fetch });
      sdk.auth.useSession("sid-123");

      await expect(sdk.core.call("test")).rejects.toThrow(WialonSdkError);
    });

    it("throws WialonSdkError on network failure", async () => {
      const fetchMock = vi.fn().mockRejectedValueOnce(new TypeError("Network error"));
      const sdk = new WialonSdk({ fetch: fetchMock as typeof fetch });
      sdk.auth.useSession("sid-123");

      await expect(sdk.core.call("test")).rejects.toThrow(WialonSdkError);
    });
  });
});

describe("WialonSdkError.fromHttpStatus()", () => {
  it("carries the transport error code alongside the status", () => {
    const error = WialonSdkError.fromHttpStatus(502, "core/search_items");

    // Every other error shape sets `code`; this one used to leave it undefined, so consumers
    // switching on `code` had to special-case HTTP failures.
    expect(error.code).toBe(-1);
    expect(error.status).toBe(502);
    expect(error.service).toBe("core/search_items");
  });
});
