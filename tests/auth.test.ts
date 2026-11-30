import { describe, expect, it, vi } from "vitest";
import { WialonSdk } from "../src";

describe("AuthService", () => {
  describe("loginWithToken()", () => {
    it("stores sid after token login", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ eid: "sid-123", user: { id: 1, nm: "Alice" } }), {
          status: 200,
        })
      );

      const sdk = new WialonSdk({ fetch: fetchMock as typeof fetch });
      const session = await sdk.auth.loginWithToken({ token: "abc" });

      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(session.sid).toBe("sid-123");
      expect(sdk.getSessionId()).toBe("sid-123");
    });

    it("sends token as params", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ eid: "sid-123" }), { status: 200 })
      );

      const sdk = new WialonSdk({ fetch: fetchMock as typeof fetch });
      await sdk.auth.loginWithToken({ token: "my-token" });

      const body = new URLSearchParams(fetchMock.mock.calls[0]?.[1]?.body as string);
      const params = JSON.parse(body.get("params") as string);
      expect(params.token).toBe("my-token");
    });

    it("uses default fl=1 when not specified", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ eid: "sid-123" }), { status: 200 })
      );

      const sdk = new WialonSdk({ fetch: fetchMock as typeof fetch });
      await sdk.auth.loginWithToken({ token: "abc" });

      const body = new URLSearchParams(fetchMock.mock.calls[0]?.[1]?.body as string);
      const params = JSON.parse(body.get("params") as string);
      expect(params.fl).toBe(1);
    });

    it("accepts custom fl flags", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ eid: "sid-123" }), { status: 200 })
      );

      const sdk = new WialonSdk({ fetch: fetchMock as typeof fetch });
      await sdk.auth.loginWithToken({ token: "abc", fl: 0x401 });

      const body = new URLSearchParams(fetchMock.mock.calls[0]?.[1]?.body as string);
      const params = JSON.parse(body.get("params") as string);
      expect(params.fl).toBe(0x401);
    });

    it("includes operateAs when specified", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ eid: "sid-123" }), { status: 200 })
      );

      const sdk = new WialonSdk({ fetch: fetchMock as typeof fetch });
      await sdk.auth.loginWithToken({ token: "abc", operateAs: "admin" });

      const body = new URLSearchParams(fetchMock.mock.calls[0]?.[1]?.body as string);
      const params = JSON.parse(body.get("params") as string);
      expect(params.operateAs).toBe("admin");
    });

    it("includes user info when present in response", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({
          eid: "sid-123",
          user: { id: 1, nm: "Alice", cls: 1 }
        }), { status: 200 })
      );

      const sdk = new WialonSdk({ fetch: fetchMock as typeof fetch });
      const session = await sdk.auth.loginWithToken({ token: "abc" });

      expect(session.user).toBeDefined();
      expect(session.user?.nm).toBe("Alice");
    });

    it("derives the user name from `au` when the response has no `user` block", async () => {
      // Real lean token/login (fl:1): no `user`, name in `au`, API host in `base_url`.
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({
          eid: "sid-123",
          au: "demo-fleet",
          base_url: "https://hst-api.wialon.eu"
        }), { status: 200 })
      );

      const sdk = new WialonSdk({ fetch: fetchMock as typeof fetch });
      const session = await sdk.auth.loginWithToken({ token: "abc" });

      expect(session.user?.nm).toBe("demo-fleet");
      expect(session.host).toBe("https://hst-api.wialon.eu");
    });

    it("captures gis_sid from the response as gisSid", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({
          eid: "sid-123",
          gis_sid: "gis-abc"
        }), { status: 200 })
      );

      const sdk = new WialonSdk({ fetch: fetchMock as typeof fetch });
      const session = await sdk.auth.loginWithToken({ token: "abc" });

      expect(session.gisSid).toBe("gis-abc");
    });

    it("stores gis_sid on the sdk runtime alongside the session id", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ eid: "sid-123", gis_sid: "gis-abc" }), { status: 200 })
      );

      const sdk = new WialonSdk({ fetch: fetchMock as typeof fetch });
      await sdk.auth.loginWithToken({ token: "abc" });

      expect(sdk.getSessionId()).toBe("sid-123");
      expect(sdk.getGisSessionId()).toBe("gis-abc");

      sdk.clearSession();
      expect(sdk.getGisSessionId()).toBeNull();
    });

    it("clears the GIS session id and the user id on logout, not just the sid", async () => {
      // A fresh Response per call: a body can only be read once.
      const fetchMock = vi.fn().mockImplementation(() =>
        Promise.resolve(
          new Response(
            JSON.stringify({ eid: "sid-123", gis_sid: "gis-abc", user: { id: 77, nm: "kt" } }),
            { status: 200 }
          )
        )
      );
      const sdk = new WialonSdk({ fetch: fetchMock as typeof fetch });
      await sdk.auth.loginWithToken({ token: "abc" });
      expect(sdk.getGisSessionId()).toBe("gis-abc");
      expect(sdk.getUserId()).toBe(77);

      await sdk.auth.logout();

      // A surviving gis_sid and uid belong to the account that just left.
      expect(sdk.getSessionId()).toBeNull();
      expect(sdk.getGisSessionId()).toBeNull();
      expect(sdk.getUserId()).toBeNull();
    });

    it("clears the whole session even when the remote logout fails", async () => {
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({ eid: "sid-123", gis_sid: "gis-abc", user: { id: 77, nm: "kt" } }),
            { status: 200 }
          )
        )
        .mockRejectedValueOnce(new Error("offline"));
      const sdk = new WialonSdk({ fetch: fetchMock as typeof fetch });
      await sdk.auth.loginWithToken({ token: "abc" });

      await expect(sdk.auth.logout()).rejects.toThrow();

      expect(sdk.getSessionId()).toBeNull();
      expect(sdk.getGisSessionId()).toBeNull();
      expect(sdk.getUserId()).toBeNull();
    });

    it("reads `au` as the authorised user name, not as an auth hash", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({
          eid: "sid-123",
          au: "demo-fleet"
        }), { status: 200 })
      );

      const sdk = new WialonSdk({ fetch: fetchMock as typeof fetch });
      const session = await sdk.auth.loginWithToken({ token: "abc" });

      // A lean token/login carries no `user` object, so `au` is the only name there is. It is not
      // a credential: feeding it to core/use_auth_hash could only ever fail.
      expect(session.user?.nm).toBe("demo-fleet");
      expect(session).not.toHaveProperty("authHash");
    });

    it("includes serverTime when present in response", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({
          eid: "sid-123",
          tm: 1700000000
        }), { status: 200 })
      );

      const sdk = new WialonSdk({ fetch: fetchMock as typeof fetch });
      const session = await sdk.auth.loginWithToken({ token: "abc" });

      expect(session.serverTime).toBe(1700000000);
    });

    it("throws when login response is missing eid", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({}), { status: 200 })
      );

      const sdk = new WialonSdk({ fetch: fetchMock as typeof fetch });
      await expect(sdk.auth.loginWithToken({ token: "abc" })).rejects.toThrow(
        "Wialon login did not return a session id."
      );

      expect(sdk.getSessionId()).toBeNull();
    });
  });

  describe("loginWithCredentials()", () => {
    it("sends user and password", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ eid: "sid-123" }), { status: 200 })
      );

      const sdk = new WialonSdk({ fetch: fetchMock as typeof fetch });
      await sdk.auth.loginWithCredentials({ username: "user@example.com", password: "secret" });

      const body = new URLSearchParams(fetchMock.mock.calls[0]?.[1]?.body as string);
      const params = JSON.parse(body.get("params") as string);
      expect(params.user).toBe("user@example.com");
      expect(params.password).toBe("secret");
    });

    it("includes operateAs when specified", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ eid: "sid-123" }), { status: 200 })
      );

      const sdk = new WialonSdk({ fetch: fetchMock as typeof fetch });
      await sdk.auth.loginWithCredentials({
        username: "user",
        password: "pass",
        operateAs: "admin"
      });

      const body = new URLSearchParams(fetchMock.mock.calls[0]?.[1]?.body as string);
      const params = JSON.parse(body.get("params") as string);
      expect(params.operateAs).toBe("admin");
    });
  });

  describe("loginWithAuthHash()", () => {
    it("sends authHash", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ eid: "sid-123" }), { status: 200 })
      );

      const sdk = new WialonSdk({ fetch: fetchMock as typeof fetch });
      await sdk.auth.loginWithAuthHash({ authHash: "hash-abc" });

      const body = new URLSearchParams(fetchMock.mock.calls[0]?.[1]?.body as string);
      const params = JSON.parse(body.get("params") as string);
      expect(params.authHash).toBe("hash-abc");
    });

    it("includes operateAs when specified", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ eid: "sid-123" }), { status: 200 })
      );

      const sdk = new WialonSdk({ fetch: fetchMock as typeof fetch });
      await sdk.auth.loginWithAuthHash({ authHash: "hash-abc", operateAs: "user" });

      const body = new URLSearchParams(fetchMock.mock.calls[0]?.[1]?.body as string);
      const params = JSON.parse(body.get("params") as string);
      expect(params.operateAs).toBe("user");
    });
  });

  describe("useSession()", () => {
    it("returns the same sid", () => {
      const sdk = new WialonSdk();
      const result = sdk.auth.useSession("external-sid");

      expect(result).toBe("external-sid");
      expect(sdk.getSessionId()).toBe("external-sid");
    });
  });

  describe("logout()", () => {
    it("calls core/logout", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({}), { status: 200 })
      );
      const sdk = new WialonSdk({ fetch: fetchMock as typeof fetch });
      sdk.auth.useSession("sid-123");

      await sdk.auth.logout();

      const body = new URLSearchParams(fetchMock.mock.calls[0]?.[1]?.body as string);
      expect(body.get("svc")).toBe("core/logout");
    });

    it("clears session after logout", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({}), { status: 200 })
      );
      const sdk = new WialonSdk({ fetch: fetchMock as typeof fetch });
      sdk.auth.useSession("sid-123");

      await sdk.auth.logout();

      expect(sdk.getSessionId()).toBeNull();
    });

    it("does nothing when no session", async () => {
      const fetchMock = vi.fn();
      const sdk = new WialonSdk({ fetch: fetchMock as typeof fetch });

      await sdk.auth.logout();

      expect(fetchMock).not.toHaveBeenCalled();
    });
  });
});
