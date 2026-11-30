import { describe, expect, it, vi } from "vitest";
import { WialonSdk, WialonSdkError } from "../src";

function createLoggedInSdk(fetchMock: ReturnType<typeof vi.fn>) {
  const sdk = new WialonSdk({ fetch: fetchMock as typeof fetch });
  sdk.auth.useSession("sid-123");
  return sdk;
}

function createMockResponse(data: unknown) {
  return new Response(JSON.stringify(data), { status: 200 });
}

describe("WialonTransport", () => {
  describe("request deduplication", () => {
    it("deduplicates identical concurrent requests", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(createMockResponse({ items: [] }));
      const sdk = createLoggedInSdk(fetchMock);

      const [result1, result2] = await Promise.all([
        sdk.core.searchItems({
          spec: { itemsType: "avl_unit", propName: "sys_name", propValueMask: "*", sortType: "sys_name" },
        }),
        sdk.core.searchItems({
          spec: { itemsType: "avl_unit", propName: "sys_name", propValueMask: "*", sortType: "sys_name" },
        }),
      ]);

      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(result1).toBeDefined();
      expect(result2).toBeDefined();
    });

    it("makes separate requests when called sequentially with different params", async () => {
      let callCount = 0;
      const fetchMock = vi.fn().mockImplementation(() => {
        callCount++;
        return Promise.resolve(createMockResponse({ items: [] }));
      });
      const sdk = createLoggedInSdk(fetchMock);

      await sdk.units.list();
      await sdk.units.list({ flags: 0x1 });

      expect(callCount).toBe(2);
    });

    it("makes separate requests for different services", async () => {
      let callCount = 0;
      const fetchMock = vi.fn().mockImplementation(() => {
        callCount++;
        return Promise.resolve(createMockResponse({ items: [] }));
      });
      const sdk = createLoggedInSdk(fetchMock);

      await sdk.units.list();
      await sdk.core.searchItem(101);

      expect(callCount).toBe(2);
    });

    it("does not deduplicate requests when AbortSignal is provided", async () => {
      let callCount = 0;
      const fetchMock = vi.fn().mockImplementation(() => {
        callCount++;
        return Promise.resolve(createMockResponse({ items: [] }));
      });
      const sdk = createLoggedInSdk(fetchMock);
      const controllerA = new AbortController();
      const controllerB = new AbortController();

      await Promise.all([
        sdk.transport.call(
          "core/search_items",
          {
            spec: {
              itemsType: "avl_unit",
              propName: "sys_name",
              propValueMask: "*",
              sortType: "sys_name",
            },
          },
          { sid: sdk.getSessionId(), signal: controllerA.signal }
        ),
        sdk.transport.call(
          "core/search_items",
          {
            spec: {
              itemsType: "avl_unit",
              propName: "sys_name",
              propValueMask: "*",
              sortType: "sys_name",
            },
          },
          { sid: sdk.getSessionId(), signal: controllerB.signal }
        ),
      ]);

      expect(callCount).toBe(2);
    });

    it("does not deduplicate writes — a second identical mutation must reach Wialon", async () => {
      const fetchMock = vi
        .fn()
        .mockImplementation(() => Promise.resolve(createMockResponse({})));
      const sdk = createLoggedInSdk(fetchMock);

      await Promise.all([
        sdk.transport.call("unit/update_event_data", { itemId: 101 }, { sid: "sid-123" }),
        sdk.transport.call("unit/update_event_data", { itemId: 101 }, { sid: "sid-123" }),
      ]);

      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it("deduplicates a write when the caller explicitly opts in", async () => {
      const fetchMock = vi
        .fn()
        .mockImplementation(() => Promise.resolve(createMockResponse({})));
      const sdk = createLoggedInSdk(fetchMock);

      await Promise.all([
        sdk.transport.call(
          "unit/update_event_data",
          { itemId: 101 },
          { sid: "sid-123", dedupe: true }
        ),
        sdk.transport.call(
          "unit/update_event_data",
          { itemId: 101 },
          { sid: "sid-123", dedupe: true }
        ),
      ]);

      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it("does not deduplicate core/batch — it carries whatever calls the caller packed", async () => {
      const fetchMock = vi
        .fn()
        .mockImplementation(() => Promise.resolve(createMockResponse([{}])));
      const sdk = createLoggedInSdk(fetchMock);
      const calls = [{ svc: "unit/update_event_data", params: { itemId: 101 } }];

      await Promise.all([sdk.core.batch(calls), sdk.core.batch(calls)]);

      expect(fetchMock).toHaveBeenCalledTimes(2);
    });
  });

  describe("malformed responses", () => {
    it("reports a non-JSON body as an SDK error naming the service", async () => {
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(
          new Response("<html>502 Bad Gateway</html>", {
            status: 200,
            headers: { "Content-Type": "text/html" },
          })
        );
      const sdk = createLoggedInSdk(fetchMock);

      const error = await sdk.core
        .searchItem(101)
        .catch((thrown: unknown) => thrown);

      expect(error).toBeInstanceOf(WialonSdkError);
      expect((error as WialonSdkError).service).toBe("core/search_item");
      expect((error as WialonSdkError).code).toBe(-1);
    });
  });

  describe("request timeout", () => {
    // Models what a real fetch does: it rejects with the signal's own reason, which is how the
    // caller's AbortError and the transport's TimeoutError stay apart.
    function createHangingFetch() {
      return vi.fn().mockImplementation((_url: string, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          init.signal?.addEventListener("abort", () =>
            reject(
              (init.signal?.reason as Error | undefined) ??
                new DOMException("The operation was aborted.", "AbortError")
            )
          );
        })
      );
    }

    it("aborts a hung request after the default 30s timeout", async () => {
      vi.useFakeTimers();
      try {
        const fetchMock = createHangingFetch();
        const sdk = createLoggedInSdk(fetchMock);

        const result = sdk.transport
          .call("core/search_items", {}, { sid: sdk.getSessionId() })
          .catch((error: unknown) => error);
        await vi.advanceTimersByTimeAsync(30_000);

        // A timeout is a failure the caller has to see, so it stays wrapped — unlike an abort.
        const error = await result;
        expect(error).toBeInstanceOf(WialonSdkError);
        expect((error as WialonSdkError).code).toBe(-1);
        expect(((error as WialonSdkError).cause as Error).name).toBe("TimeoutError");
      } finally {
        vi.useRealTimers();
      }
    });

    it("clears the pending entry after a timeout so a retry issues a new request", async () => {
      vi.useFakeTimers();
      try {
        const fetchMock = createHangingFetch();
        const sdk = createLoggedInSdk(fetchMock);

        const first = sdk.transport
          .call("core/search_items", {}, { sid: sdk.getSessionId() })
          .catch((error: unknown) => error);
        await vi.advanceTimersByTimeAsync(30_000);
        await first;

        const second = sdk.transport
          .call("core/search_items", {}, { sid: sdk.getSessionId() })
          .catch((error: unknown) => error);
        await vi.advanceTimersByTimeAsync(30_000);
        await second;

        expect(fetchMock).toHaveBeenCalledTimes(2);
      } finally {
        vi.useRealTimers();
      }
    });

    it("clears the timeout timer when the request resolves in time", async () => {
      vi.useFakeTimers();
      try {
        const fetchMock = vi.fn().mockResolvedValueOnce(createMockResponse({ items: [] }));
        const sdk = createLoggedInSdk(fetchMock);

        await sdk.transport.call("core/search_items", {}, { sid: sdk.getSessionId() });

        expect(vi.getTimerCount()).toBe(0);
      } finally {
        vi.useRealTimers();
      }
    });

    it("still honors a caller-provided abort signal", async () => {
      const fetchMock = createHangingFetch();
      const sdk = createLoggedInSdk(fetchMock);
      const controller = new AbortController();

      const result = sdk.transport
        .call("core/search_items", {}, { sid: sdk.getSessionId(), signal: controller.signal })
        .catch((error: unknown) => error);
      controller.abort();

      // A cancelled request is not a failed one: the AbortError reaches the caller untouched so
      // React Query can drop the query instead of retrying it.
      const error = await result;
      expect(error).toBeInstanceOf(Error);
      expect((error as Error).name).toBe("AbortError");
      expect(error).not.toBeInstanceOf(WialonSdkError);
    });
  });

  describe("default fetch", () => {
    it("calls the global fetch on the global object, not on the transport", async () => {
      const original = globalThis.fetch;
      // A browser's fetch is a method of `window` and refuses any other receiver. Node does not
      // check, which is what let an unbound `config.fetch ?? fetch` pass every test and still
      // fail in a browser with "Illegal invocation".
      const strictFetch = vi.fn(function (this: unknown) {
        if (this !== undefined && this !== globalThis) {
          throw new TypeError("Illegal invocation");
        }
        return Promise.resolve(createMockResponse({ items: [] }));
      });
      globalThis.fetch = strictFetch;

      try {
        const sdk = new WialonSdk();
        sdk.auth.useSession("sid-123");

        await expect(
          sdk.transport.call("core/search_items", {}, { sid: "sid-123" })
        ).resolves.toEqual({ items: [] });
        expect(strictFetch).toHaveBeenCalledTimes(1);
      } finally {
        globalThis.fetch = original;
      }
    });
  });

  describe("auth calls (without session)", () => {
    it("loginWithToken works without existing session", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ eid: "new-sid" }), { status: 200 })
      );
      const sdk = new WialonSdk({ fetch: fetchMock as typeof fetch });

      const session = await sdk.auth.loginWithToken({ token: "abc" });

      expect(session.sid).toBe("new-sid");
      expect(sdk.getSessionId()).toBe("new-sid");
    });

    it("loginWithCredentials works without existing session", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ eid: "cred-sid" }), { status: 200 })
      );
      const sdk = new WialonSdk({ fetch: fetchMock as typeof fetch });

      const session = await sdk.auth.loginWithCredentials({
        username: "user",
        password: "pass",
      });

      expect(session.sid).toBe("cred-sid");
    });

    it("logout works without existing session", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({}), { status: 200 })
      );
      const sdk = new WialonSdk({ fetch: fetchMock as typeof fetch });

      await expect(sdk.auth.logout()).resolves.not.toThrow();
      expect(sdk.getSessionId()).toBeNull();
    });

    it("logout clears session even if request fails", async () => {
      const fetchMock = vi.fn().mockRejectedValueOnce(new Error("Network error"));
      const sdk = new WialonSdk({ fetch: fetchMock as typeof fetch });
      sdk.auth.useSession("sid-123");

      await expect(sdk.auth.logout()).rejects.toThrow();
      expect(sdk.getSessionId()).toBeNull();
    });
  });

  describe("session management", () => {
    it("useSession sets session id", () => {
      const sdk = new WialonSdk();

      const sid = sdk.auth.useSession("test-sid");

      expect(sid).toBe("test-sid");
      expect(sdk.getSessionId()).toBe("test-sid");
    });

    it("clearSession clears session id", () => {
      const sdk = new WialonSdk();
      sdk.auth.useSession("test-sid");

      sdk.clearSession();

      expect(sdk.getSessionId()).toBeNull();
    });

    it("loginWithToken overwrites existing session", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ eid: "new-sid" }), { status: 200 })
      );
      const sdk = new WialonSdk({ fetch: fetchMock as typeof fetch });
      sdk.auth.useSession("old-sid");

      await sdk.auth.loginWithToken({ token: "abc" });

      expect(sdk.getSessionId()).toBe("new-sid");
    });
  });

  describe("default host and URLs", () => {
    it("uses default wialon host", async () => {
      const fetchMock = vi.fn().mockResolvedValue(createMockResponse({ items: [] }));
      const sdk = new WialonSdk({ fetch: fetchMock as typeof fetch });
      sdk.auth.useSession("sid-123");

      await sdk.core.searchItems({
        spec: { itemsType: "avl_unit", propName: "sys_name", propValueMask: "*", sortType: "sys_name" },
      });

      const call = fetchMock.mock.calls[0];
      expect(call).toBeDefined();
      if (!call) {
        throw new Error("Expected fetch to be called");
      }
      const url = call[0] as string;
      expect(url).toContain("hst-api.wialon.com");
    });

    it("uses custom host when specified", async () => {
      const fetchMock = vi.fn().mockResolvedValue(createMockResponse({ items: [] }));
      const sdk = new WialonSdk({
        host: "https://custom.wialon.com",
        fetch: fetchMock as typeof fetch,
      });
      sdk.auth.useSession("sid-123");

      await sdk.core.searchItems({
        spec: { itemsType: "avl_unit", propName: "sys_name", propValueMask: "*", sortType: "sys_name" },
      });

      const call = fetchMock.mock.calls[0];
      expect(call).toBeDefined();
      if (!call) {
        throw new Error("Expected fetch to be called");
      }
      const url = call[0] as string;
      expect(url).toContain("custom.wialon.com");
    });

    it("uses custom apiUrl when specified", async () => {
      const fetchMock = vi.fn().mockResolvedValue(createMockResponse({ items: [] }));
      const sdk = new WialonSdk({
        apiUrl: "https://proxy.example.com/api/wialon",
        fetch: fetchMock as typeof fetch,
      });
      sdk.auth.useSession("sid-123");

      await sdk.core.searchItems({
        spec: { itemsType: "avl_unit", propName: "sys_name", propValueMask: "*", sortType: "sys_name" },
      });

      const call = fetchMock.mock.calls[0];
      expect(call).toBeDefined();
      if (!call) {
        throw new Error("Expected fetch to be called");
      }
      const url = call[0] as string;
      expect(url).toBe("https://proxy.example.com/api/wialon");
    });
  });

  describe("request cancellation", () => {
    it("passes AbortSignal option to fetch", async () => {
      const fetchMock = vi.fn().mockImplementation((_url, init?: RequestInit) => {
        if (init?.signal?.aborted) {
          return Promise.reject(
            (init.signal.reason as Error | undefined) ??
              new DOMException("The operation was aborted.", "AbortError")
          );
        }
        return Promise.resolve(createMockResponse({ items: [] }));
      });
      const sdk = createLoggedInSdk(fetchMock);

      const controller = new AbortController();
      controller.abort();

      await expect(
        sdk.transport.call(
          "core/search_items",
          {
            spec: {
              itemsType: "avl_unit",
              propName: "sys_name",
              propValueMask: "*",
              sortType: "sys_name",
            },
          },
          { sid: sdk.getSessionId(), signal: controller.signal }
        )
      ).rejects.toThrowError(expect.objectContaining({ name: "AbortError" }));

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const call = fetchMock.mock.calls[0];
      expect(call).toBeDefined();
      if (!call) {
        throw new Error("Expected fetch to be called");
      }
      // The transport links the caller's signal with its timeout signal, so fetch receives a
      // composite signal that is aborted whenever the caller's signal is.
      expect(call[1]?.signal?.aborted).toBe(true);
    });
  });

  describe("WialonSdk integration", () => {
    it("initializes all services", () => {
      const sdk = new WialonSdk();

      expect(sdk.auth).toBeDefined();
      expect(sdk.core).toBeDefined();
      expect(sdk.units).toBeDefined();
      expect(sdk.trips).toBeDefined();
      expect(sdk.drivers).toBeDefined();
      expect(sdk.geofences).toBeDefined();
      expect(sdk.events).toBeDefined();
      expect(sdk.properties).toBeDefined();
    });

    it("shares transport across all services", async () => {
      let callCount = 0;
      const fetchMock = vi.fn().mockImplementation(() => {
        callCount++;
        return Promise.resolve(createMockResponse({ items: [] }));
      });
      const sdk = new WialonSdk({ fetch: fetchMock as typeof fetch });
      sdk.auth.useSession("sid-123");

      await sdk.units.list();
      await sdk.core.call("test");
      await sdk.drivers.list();

      expect(callCount).toBe(3);
      const sids = fetchMock.mock.calls.map((call) =>
        new URLSearchParams(call[1]?.body as string).get("sid")
      );
      expect(sids).toEqual(["sid-123", "sid-123", "sid-123"]);
    });
  });
});
