import { describe, expect, it, vi } from "vitest";
import { WialonSdk, isBatchError } from "../src";

function createLoggedInSdk(fetchMock: ReturnType<typeof vi.fn>) {
  const sdk = new WialonSdk({ fetch: fetchMock as typeof fetch });
  sdk.auth.useSession("sid-123");
  return sdk;
}

function bodyOf(fetchMock: ReturnType<typeof vi.fn>, index = 0) {
  return new URLSearchParams(String(fetchMock.mock.calls[index]?.[1]?.body));
}

function paramsOf(fetchMock: ReturnType<typeof vi.fn>, index = 0) {
  return JSON.parse(bodyOf(fetchMock, index).get("params") as string);
}

const mockInterval = {
  id: 3,
  n: "Oil change",
  t: "",
  im: 15000,
  it: 0,
  ie: 0,
  pm: 120000,
  pt: 1700000000,
  pe: 0,
  c: 2,
};

describe("MaintenanceService", () => {
  describe("readIntervals()", () => {
    it("requests units with the maintenance, counters and custom-property flags", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ items: [{ id: 101, nm: "Truck", si: { "0": mockInterval } }] }), {
          status: 200,
        })
      );
      const sdk = createLoggedInSdk(fetchMock);

      await sdk.maintenance.readIntervals();

      expect(bodyOf(fetchMock).get("svc")).toBe("core/search_items");
      const params = paramsOf(fetchMock);
      expect(params.spec.itemsType).toBe("avl_unit");
      expect(params.force).toBe(1);
      // BASE | MAINTENANCE | COUNTERS | CUSTOM_PROPERTIES
      expect(params.flags).toBe(0x1 | 0x8000 | 0x2000 | 0x2);
    });

    it("returns an empty list when Wialon sends no items", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({}), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      await expect(sdk.maintenance.readIntervals()).resolves.toEqual([]);
    });
  });

  describe("updateInterval()", () => {
    it("sends the interval payload to unit/update_service_interval", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify([3, mockInterval]), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      const result = await sdk.maintenance.updateInterval({
        itemId: 101,
        id: 3,
        callMode: "update",
        n: "Oil change",
        im: 15000,
      });

      expect(bodyOf(fetchMock).get("svc")).toBe("unit/update_service_interval");
      const params = paramsOf(fetchMock);
      expect(params.itemId).toBe(101);
      expect(params.callMode).toBe("update");
      expect(params.im).toBe(15000);
      expect(result[0]).toBe(3);
      expect(result[1]?.n).toBe("Oil change");
    });

    it("returns a null interval when the write was a delete", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify([3, null]), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      const result = await sdk.maintenance.updateInterval({
        itemId: 101,
        id: 3,
        callMode: "delete",
      });

      expect(result).toEqual([3, null]);
    });
  });

  describe("registerEvent()", () => {
    it("sends the registry event to unit/registry_maintenance_event", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({}), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      await sdk.maintenance.registerEvent({
        itemId: 101,
        date: 1700000000,
        info: "Oil change",
        description: "",
        cost: 250,
        duration: 0,
        location: "",
        x: 0,
        y: 0,
        mileage: 120000,
        eh: 0,
        done_svcs: "",
      });

      expect(bodyOf(fetchMock).get("svc")).toBe("unit/registry_maintenance_event");
      const params = paramsOf(fetchMock);
      expect(params.itemId).toBe(101);
      expect(params.info).toBe("Oil change");
      expect(params.cost).toBe(250);
      // The baseline is advanced explicitly via updateInterval, so no native double-reset.
      expect(params.done_svcs).toBe("");
    });
  });

  describe("batchUpdateIntervals()", () => {
    it("packs the writes into Wialon's core/batch envelope", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify([[3, mockInterval], [4, mockInterval]]), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      await sdk.maintenance.batchUpdateIntervals([
        { itemId: 101, id: 0, callMode: "create", n: "Oil change" },
        { itemId: 102, id: 0, callMode: "create", n: "Oil change" },
      ]);

      expect(bodyOf(fetchMock).get("svc")).toBe("core/batch");
      const parsed = paramsOf(fetchMock);
      expect(parsed.flags).toBe(0);
      expect(parsed.params).toHaveLength(2);
      expect(parsed.params[0].svc).toBe("unit/update_service_interval");
      expect(parsed.params[1].params.itemId).toBe(102);
    });

    it("returns per-write failures inline so the caller can narrow them", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify([[3, mockInterval], { error: 7 }]), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      const results = await sdk.maintenance.batchUpdateIntervals([
        { itemId: 101, id: 0, callMode: "create", n: "Oil change" },
        { itemId: 102, id: 0, callMode: "create", n: "Oil change" },
      ]);

      expect(isBatchError(results[0])).toBe(false);
      expect(isBatchError(results[1])).toBe(true);
    });
  });

  describe("loadEvents()", () => {
    it("loads the event messages for a window", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({ messages: [{ t: 1700000000, tp: "evt", et: "Oil change" }] }),
          { status: 200 }
        )
      );
      const sdk = createLoggedInSdk(fetchMock);

      const messages = await sdk.maintenance.loadEvents(101, 1699999000, 1700001000);

      expect(bodyOf(fetchMock).get("svc")).toBe("messages/load_interval");
      const params = paramsOf(fetchMock);
      expect(params.itemId).toBe(101);
      expect(params.timeFrom).toBe(1699999000);
      expect(params.timeTo).toBe(1700001000);
      expect(params.flags).toBe(0x600);
      expect(messages[0]?.et).toBe("Oil change");
    });

    it("returns an empty list when the unit has no messages", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({}), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      await expect(sdk.maintenance.loadEvents(101, 0, 1)).resolves.toEqual([]);
    });
  });

  describe("deleteLoadedMessage()", () => {
    it("deletes by index within the loaded interval", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({}), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      await sdk.maintenance.deleteLoadedMessage(0);

      expect(bodyOf(fetchMock).get("svc")).toBe("messages/delete_message");
      expect(paramsOf(fetchMock).msgIndex).toBe("0");
    });

    it("issues every delete — two deletes of index 0 remove two messages", async () => {
      const fetchMock = vi
        .fn()
        .mockImplementation(() =>
          Promise.resolve(new Response(JSON.stringify({}), { status: 200 }))
        );
      const sdk = createLoggedInSdk(fetchMock);

      await Promise.all([
        sdk.maintenance.deleteLoadedMessage(0),
        sdk.maintenance.deleteLoadedMessage(0),
      ]);

      expect(fetchMock).toHaveBeenCalledTimes(2);
    });
  });
});

describe("MaintenanceService.loadEvents()", () => {
  it("defaults to the 512-message cap and lets a caller raise it", async () => {
    const fetchMock = vi
      .fn()
      .mockImplementation(() =>
        Promise.resolve(new Response(JSON.stringify({ messages: [] }), { status: 200 }))
      );
    const sdk = createLoggedInSdk(fetchMock);

    await sdk.maintenance.loadEvents(101, 1700000000, 1700086400);
    await sdk.maintenance.loadEvents(101, 1700000000, 1700086400, 5000);

    expect(paramsOf(fetchMock, 0).loadCount).toBe(512);
    expect(paramsOf(fetchMock, 1).loadCount).toBe(5000);
  });
});
