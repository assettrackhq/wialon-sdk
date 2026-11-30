import { describe, expect, it, vi } from "vitest";
import { WialonSdk, type WialonEventsLoadRequest } from "../src";

function createLoggedInSdk(fetchMock: ReturnType<typeof vi.fn>) {
  const sdk = new WialonSdk({ fetch: fetchMock as typeof fetch });
  sdk.auth.useSession("sid-123");
  return sdk;
}

const mockEventsResponse = {
  events: [],
  states: {},
  selector: { trips: {} },
  summary: {},
};

describe("EventsService", () => {
  describe("load()", () => {
    it("calls events/load with request params", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify(mockEventsResponse), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      const request: WialonEventsLoadRequest = {
        itemId: 123,
        ivalType: 1,
        timeFrom: 1700000000,
        timeTo: 1700100000,
        selector: { timeFrom: 1700000000, timeTo: 1700100000, detalization: 239, expr: "*" },
        detectors: [{ type: "trips", filter1: 0 }],
        measure: 0,
      };

      await sdk.events.load(request);

      const body = new URLSearchParams(fetchMock.mock.calls[0]?.[1]?.body as string);
      expect(body.get("svc")).toBe("events/load");
      const params = JSON.parse(body.get("params") as string);
      expect(params.itemId).toBe(123);
      expect(params.timeFrom).toBe(1700000000);
      expect(params.detectors).toHaveLength(1);
    });

  });

  describe("loadMany()", () => {
    it("calls core/batch with multiple events/load requests", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify([mockEventsResponse, mockEventsResponse]), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      const requests: WialonEventsLoadRequest[] = [
        {
          itemId: 123,
          ivalType: 1,
          timeFrom: 1700000000,
          timeTo: 1700100000,
          selector: { timeFrom: 1700000000, timeTo: 1700100000, detalization: 239, expr: "*" },
          detectors: [{ type: "trips", filter1: 0 }],
          measure: 0,
        },
        {
          itemId: 456,
          ivalType: 1,
          timeFrom: 1700000000,
          timeTo: 1700100000,
          selector: { timeFrom: 1700000000, timeTo: 1700100000, detalization: 239, expr: "*" },
          detectors: [{ type: "trips", filter1: 0 }],
          measure: 0,
        },
      ];

      await sdk.events.loadMany(requests);

      const body = new URLSearchParams(fetchMock.mock.calls[0]?.[1]?.body as string);
      expect(body.get("svc")).toBe("core/batch");
      const parsed = JSON.parse(body.get("params") as string);
      expect(parsed.flags).toBe(0);
      expect(parsed.params).toHaveLength(2);
      expect(parsed.params[0].svc).toBe("events/load");
      expect(parsed.params[1].svc).toBe("events/load");
    });
  });
});
