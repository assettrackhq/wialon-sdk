import { afterEach, describe, expect, it, vi } from "vitest";
import { WialonSdk } from "../src";

function createLoggedInSdk(fetchMock: ReturnType<typeof vi.fn>) {
  const sdk = new WialonSdk({ fetch: fetchMock as typeof fetch });
  sdk.auth.useSession("sid-123");
  return sdk;
}

function sentCall(fetchMock: ReturnType<typeof vi.fn>, index = 0) {
  const body = new URLSearchParams(
    fetchMock.mock.calls[index]?.[1]?.body as string
  );
  return {
    svc: body.get("svc"),
    params: JSON.parse(body.get("params") as string),
  };
}

const messagesResponse = {
  count: 1,
  messages: [{ t: 1700000000, pos: { t: 1700000000, x: 10, y: 20, s: 42, c: 90 } }],
};

afterEach(() => {
  vi.useRealTimers();
});

describe("MessagesService", () => {
  describe("loadInterval()", () => {
    it("passes the window and the flags through untouched", async () => {
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(
          new Response(JSON.stringify(messagesResponse), { status: 200 })
        );
      const sdk = createLoggedInSdk(fetchMock);

      const result = await sdk.messages.loadInterval({
        itemId: 12345,
        timeFrom: 1700000000,
        timeTo: 1700100000,
        flags: 1,
        flagsMask: 0,
        loadCount: 100,
      });

      const { svc, params } = sentCall(fetchMock);
      expect(svc).toBe("messages/load_interval");
      expect(params).toEqual({
        itemId: 12345,
        timeFrom: 1700000000,
        timeTo: 1700100000,
        flags: 1,
        flagsMask: 0,
        loadCount: 100,
      });
      expect(result.messages).toHaveLength(1);
    });
  });

  describe("loadLast()", () => {
    it("defaults lastTime to now and loadCount to lastCount", async () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(
          new Response(JSON.stringify(messagesResponse), { status: 200 })
        );
      const sdk = createLoggedInSdk(fetchMock);

      await sdk.messages.loadLast({
        itemId: 12345,
        lastCount: 10,
        flags: 1,
        flagsMask: 0,
      });

      const { svc, params } = sentCall(fetchMock);
      expect(svc).toBe("messages/load_last");
      expect(params.lastTime).toBe(Math.floor(Date.parse("2026-01-01T00:00:00Z") / 1000));
      expect(params.loadCount).toBe(10);
    });

    it("keeps an explicit lastTime and loadCount", async () => {
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(
          new Response(JSON.stringify(messagesResponse), { status: 200 })
        );
      const sdk = createLoggedInSdk(fetchMock);

      await sdk.messages.loadLast({
        itemId: 12345,
        lastTime: 1700000000,
        lastCount: 10,
        flags: 1,
        flagsMask: 0,
        loadCount: 50,
      });

      const { params } = sentCall(fetchMock);
      expect(params.lastTime).toBe(1700000000);
      expect(params.loadCount).toBe(50);
    });
  });

  describe("unload()", () => {
    it("calls messages/unload", async () => {
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(new Response("{}", { status: 200 }));
      const sdk = createLoggedInSdk(fetchMock);

      await sdk.messages.unload();

      expect(sentCall(fetchMock).svc).toBe("messages/unload");
    });
  });
});
