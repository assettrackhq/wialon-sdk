import { describe, expect, it, vi } from "vitest";
import { WialonSdk } from "../src";

function createLoggedInSdk(fetchMock: ReturnType<typeof vi.fn>) {
  const sdk = new WialonSdk({ fetch: fetchMock as typeof fetch });
  sdk.auth.useSession("sid-123");
  return sdk;
}

const mockEventsResponse = {
  events: [],
  states: {},
  selector: { trips: { "0": [{ from: { t: 1000, x: 18.2, y: 59.2 }, to: { t: 2000, x: 18.3, y: 59.3 } }] } },
  summary: { distance: 10000 },
};

describe("TripsService", () => {
  describe("load()", () => {
    it("calls events/load with correct params", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify(mockEventsResponse), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      await sdk.trips.load({
        unitId: 101,
        timeFrom: 1700000000,
        timeTo: 1700100000,
      });

      const body = new URLSearchParams(fetchMock.mock.calls[0]?.[1]?.body as string);
      expect(body.get("svc")).toBe("events/load");
      const params = JSON.parse(body.get("params") as string);
      expect(params.itemId).toBe(101);
      expect(params.timeFrom).toBe(1700000000);
      expect(params.timeTo).toBe(1700100000);
      expect(params.ivalType).toBe(1);
    });

    it("includes counters detector when requested", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify(mockEventsResponse), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      await sdk.trips.load({
        unitId: 101,
        timeFrom: 1700000000,
        timeTo: 1700100000,
        includeCounters: true,
      });

      const body = new URLSearchParams(fetchMock.mock.calls[0]?.[1]?.body as string);
      const params = JSON.parse(body.get("params") as string);
      expect(params.detectors).toHaveLength(2);
      expect(params.detectors[1].type).toBe("counters");
    });

    it("uses custom detalization", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify(mockEventsResponse), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      await sdk.trips.load({
        unitId: 101,
        timeFrom: 1700000000,
        timeTo: 1700100000,
        detalization: 100,
      });

      const body = new URLSearchParams(fetchMock.mock.calls[0]?.[1]?.body as string);
      const params = JSON.parse(body.get("params") as string);
      expect(params.selector.detalization).toBe(100);
    });

    it("returns events response", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify(mockEventsResponse), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      const result = await sdk.trips.load({
        unitId: 101,
        timeFrom: 1700000000,
        timeTo: 1700100000,
      });

      expect(result.selector).toBeDefined();
    });
  });

  describe("loadMany()", () => {
    it("calls core/batch with multiple events/load requests", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify([mockEventsResponse, mockEventsResponse]), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      await sdk.trips.loadMany([
        { unitId: 101, timeFrom: 1700000000, timeTo: 1700100000 },
        { unitId: 102, timeFrom: 1700000000, timeTo: 1700100000 },
      ]);

      const body = new URLSearchParams(fetchMock.mock.calls[0]?.[1]?.body as string);
      expect(body.get("svc")).toBe("core/batch");
      const parsed = JSON.parse(body.get("params") as string);
      expect(parsed.params).toHaveLength(2);
      expect(parsed.params[0].svc).toBe("events/load");
      expect(parsed.params[0].params.itemId).toBe(101);
      expect(parsed.params[1].params.itemId).toBe(102);
    });

    it("returns results with unit ids", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify([mockEventsResponse, mockEventsResponse]), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      const results = await sdk.trips.loadMany([
        { unitId: 101, timeFrom: 1700000000, timeTo: 1700100000 },
        { unitId: 102, timeFrom: 1700000000, timeTo: 1700100000 },
      ]);

      const first = results[0];
      const second = results[1];
      expect(first).toBeDefined();
      expect(second).toBeDefined();
      if (!first || !second) {
        throw new Error("Expected two loadMany results");
      }

      expect(first.unitId).toBe(101);
      expect(second.unitId).toBe(102);
    });

    it("preserves counters detectors for payloads that request them", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify([mockEventsResponse, mockEventsResponse]), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      await sdk.trips.loadMany([
        {
          unitId: 101,
          timeFrom: 1700000000,
          timeTo: 1700100000,
          includeCounters: true,
        },
        {
          unitId: 102,
          timeFrom: 1700000000,
          timeTo: 1700100000,
        },
      ]);

      const body = new URLSearchParams(fetchMock.mock.calls[0]?.[1]?.body as string);
      const parsed = JSON.parse(body.get("params") as string);
      expect(parsed.params[0].params.detectors).toHaveLength(2);
      expect(parsed.params[0].params.detectors[1].type).toBe("counters");
      expect(parsed.params[1].params.detectors).toHaveLength(1);
    });

    it("handles partial responses", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify([mockEventsResponse]), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      const results = await sdk.trips.loadMany([
        { unitId: 101, timeFrom: 1700000000, timeTo: 1700100000 },
        { unitId: 102, timeFrom: 1700000000, timeTo: 1700100000 },
      ]);

      const first = results[0];
      const second = results[1];
      expect(first).toBeDefined();
      expect(second).toBeDefined();
      if (!first || !second) {
        throw new Error("Expected two loadMany results");
      }

      expect(first.response).toBeDefined();
      expect(second.response).toBeUndefined();
    });
  });

  describe("updateStatus()", () => {
    it("calls unit/update_event_data with status", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({}), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      await sdk.trips.updateStatus({
        unitId: 101,
        timeFrom: 1000,
        timeTo: 2000,
        status: "Business",
      });

      expect(fetchMock).toHaveBeenCalled();
      const body = new URLSearchParams(fetchMock.mock.calls[0]?.[1]?.body as string);
      expect(body.get("svc")).toBe("unit/update_event_data");
      const params = JSON.parse(decodeURIComponent(body.get("params") as string));
      expect(params.itemId).toBe(101);
      expect(params.eventType).toBe("trips");
      expect(params.params.ui_text).toBe("Business");
    });

    it("includes userName and changedAt when provided", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({}), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      await sdk.trips.updateStatus({
        unitId: 101,
        timeFrom: 1000,
        timeTo: 2000,
        status: "Personal",
        userName: "John",
        changedAt: 1700000000,
      });

      const body = new URLSearchParams(fetchMock.mock.calls[0]?.[1]?.body as string);
      const params = JSON.parse(decodeURIComponent(body.get("params") as string));
      expect(params.params.un).toBe("John");
      expect(params.params.tc).toBe(1700000000);
    });

    it("preserves existing params", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({}), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      await sdk.trips.updateStatus({
        unitId: 101,
        timeFrom: 1000,
        timeTo: 2000,
        status: "Business",
        existingParams: { nt: "Note", un: "Original" },
      });

      const body = new URLSearchParams(fetchMock.mock.calls[0]?.[1]?.body as string);
      const params = JSON.parse(decodeURIComponent(body.get("params") as string));
      expect(params.params.nt).toBe("Note");
    });
  });

  describe("updateNote()", () => {
    it("calls unit/update_event_data with note", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({}), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      await sdk.trips.updateNote({
        unitId: 101,
        timeFrom: 1000,
        timeTo: 2000,
        note: "Customer delivery",
      });

      expect(fetchMock).toHaveBeenCalled();
      const body = new URLSearchParams(fetchMock.mock.calls[0]?.[1]?.body as string);
      expect(body.get("svc")).toBe("unit/update_event_data");
      const params = JSON.parse(decodeURIComponent(body.get("params") as string));
      expect(params.params.nt).toBe("Customer delivery");
    });
  });

  describe("batchUpdateStatuses()", () => {
    it("calls core/batch with multiple status updates", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify([{ error: 0 }, { error: 0 }]), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      await sdk.trips.batchUpdateStatuses([
        { unitId: 101, timeFrom: 1000, timeTo: 2000, status: "Business" },
        { unitId: 102, timeFrom: 1000, timeTo: 2000, status: "Personal" },
      ]);

      const body = new URLSearchParams(fetchMock.mock.calls[0]?.[1]?.body as string);
      expect(body.get("svc")).toBe("core/batch");
      const parsed = JSON.parse(body.get("params") as string);
      expect(parsed.params).toHaveLength(2);
      expect(parsed.params[0].params.params.ui_text).toBe("Business");
      expect(parsed.params[1].params.params.ui_text).toBe("Personal");
    });
  });

  describe("batchUpdateNotes()", () => {
    it("calls core/batch with multiple note updates", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify([{ error: 0 }, { error: 0 }]), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      await sdk.trips.batchUpdateNotes([
        { unitId: 101, timeFrom: 1000, timeTo: 2000, note: "Note 1" },
        { unitId: 102, timeFrom: 1000, timeTo: 2000, note: "Note 2" },
      ]);

      const body = new URLSearchParams(fetchMock.mock.calls[0]?.[1]?.body as string);
      const parsed = JSON.parse(body.get("params") as string);
      expect(parsed.params).toHaveLength(2);
      expect(parsed.params[0].params.params.nt).toBe("Note 1");
      expect(parsed.params[1].params.params.nt).toBe("Note 2");
    });
  });

  it("builds batch status updates through core/batch (original test)", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ eid: "sid-123" }), { status: 200 })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify([{ error: 0 }]), { status: 200 })
      );

    const sdk = new WialonSdk({ fetch: fetchMock as typeof fetch });
    await sdk.auth.loginWithToken({ token: "abc" });

    await sdk.trips.batchUpdateStatuses([
      {
        unitId: 101,
        timeFrom: 1000,
        timeTo: 2000,
        status: "Business",
        userName: "bot",
      },
    ]);

    const request = fetchMock.mock.calls[1]?.[1];
    const body = request?.body as URLSearchParams;

    expect(body.get("svc")).toBe("core/batch");
    expect(body.get("sid")).toBe("sid-123");
    expect(body.get("params")).toContain("unit/update_event_data");
    expect(body.get("params")).toContain('"ui_text":"Business"');
  });
});
