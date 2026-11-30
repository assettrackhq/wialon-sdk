import { describe, expect, it, vi } from "vitest";
import { WialonSdk } from "../src";

function createLoggedInSdk(fetchMock: ReturnType<typeof vi.fn>) {
  const sdk = new WialonSdk({ fetch: fetchMock as typeof fetch });
  sdk.auth.useSession("sid-123");
  return sdk;
}

const mockDriverResource = {
  id: 2001,
  nm: "Test Resource",
  uacl: 0x20F,
  drvrs: {
    "1": {
      id: 1,
      n: "John Driver",
      c: "JD001",
      p: "+1234567890",
      e: "john@example.com",
      ds: "Lead driver",
      jp: { license: "C", region: 7 },
      ej: "{\"badge\":\"A1\"}",
      ct: 1700000000,
      mt: 1700100000,
      bu: 101,
      pu: 100,
      bt: 1700050000,
      pos: { y: 52.1, x: 21.0 },
      infr: { a: 1, t: 1700050000 },
    },
    "2": { id: 2, n: "Jane Driver", c: "JD002", ct: 1700200000 },
  },
};

describe("DriversService", () => {
  describe("list()", () => {
    it("returns flat list of drivers from resources", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ items: [mockDriverResource] }), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      const drivers = await sdk.drivers.list();
      const first = drivers[0];
      expect(first).toBeDefined();
      if (!first) {
        throw new Error("Expected at least one driver");
      }

      expect(drivers).toHaveLength(2);
      expect(first.name).toBe("John Driver");
      expect(first.resourceId).toBe(2001);
      expect(first.code).toBe("JD001");
      expect(first.phone).toBe("+1234567890");
      expect(first.email).toBe("john@example.com");
    });

    it("returns a string name and code for a numerically-named driver", async () => {
      // Wialon serialises an all-digit name or code as a JSON number, and every consumer of
      // `name` treats it as a string.
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            items: [{ id: 2001, nm: "Test Resource", drvrs: { "1": { id: 1, n: 1234, c: 5678 } } }],
          }),
          { status: 200 }
        )
      );
      const sdk = createLoggedInSdk(fetchMock);

      const drivers = await sdk.drivers.list();

      expect(drivers[0]?.name).toBe("1234");
      expect(drivers[0]?.code).toBe("5678");
    });

    it("falls back to an empty name when Wialon sends none", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            items: [{ id: 2001, nm: "Test Resource", drvrs: { "1": { id: 1 } } }],
          }),
          { status: 200 }
        )
      );
      const sdk = createLoggedInSdk(fetchMock);

      const drivers = await sdk.drivers.list();

      expect(drivers[0]?.name).toBe("");
    });

    it("normalizes current assignment and custom driver fields", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ items: [mockDriverResource] }), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      const [driver] = await sdk.drivers.list();

      expect(driver?.boundUnit).toBe(101);
      expect(driver?.previousBoundUnit).toBe(100);
      expect(driver?.boundTime).toBe(1700050000);
      expect(driver?.description).toBe("Lead driver");
      expect(driver?.customFields).toEqual({ license: "C", region: "7" });
      expect(driver?.extendedJson).toBe("{\"badge\":\"A1\"}");
      expect(driver?.position).toEqual({ latitude: 52.1, longitude: 21 });
      expect(driver?.infringements).toEqual({ a: 1, t: 1700050000 });
    });

    it("generates unique composite IDs from resource and driver", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ items: [mockDriverResource] }), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      const drivers = await sdk.drivers.list();
      const first = drivers[0];
      expect(first).toBeDefined();
      if (!first) {
        throw new Error("Expected at least one driver");
      }

      expect(first.id).toBe(2001000001);
      expect(first.originalDriverId).toBe(1);
    });

    it("omits optional fields when not present", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ items: [mockDriverResource] }), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      const drivers = await sdk.drivers.list();

      const jane = drivers.find(d => d.name === "Jane Driver");
      expect(jane).toBeDefined();
      expect(jane?.code).toBe("JD002");
      expect(jane?.phone).toBeUndefined();
      expect(jane?.email).toBeUndefined();
    });

    it("includes permission flag when includePermissions is true", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ items: [mockDriverResource] }), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      const drivers = await sdk.drivers.list(true);
      const first = drivers[0];
      expect(first).toBeDefined();
      if (!first) {
        throw new Error("Expected at least one driver");
      }

      expect(first.hasManagePermission).toBe(true);
    });

    it("sets hasManagePermission to true when includePermissions is false", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ items: [mockDriverResource] }), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      const drivers = await sdk.drivers.list(false);
      const first = drivers[0];
      expect(first).toBeDefined();
      if (!first) {
        throw new Error("Expected at least one driver");
      }

      expect(first.hasManagePermission).toBe(true);
    });

    it("returns empty array when no resources", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ items: [] }), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      const drivers = await sdk.drivers.list();

      expect(drivers).toHaveLength(0);
    });
  });

  describe("getUnitDrivers()", () => {
    it("calls resource/get_unit_drivers", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({}), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      await sdk.drivers.getUnitDrivers({ resourceId: 2001 });

      const body = new URLSearchParams(fetchMock.mock.calls[0]?.[1]?.body as string);
      expect(body.get("svc")).toBe("resource/get_unit_drivers");
      const params = JSON.parse(body.get("params") as string);
      expect(params.itemId).toBe(2001);
      expect(params.unitId).toBe(0);
    });

    it("passes optional time range", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({}), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      await sdk.drivers.getUnitDrivers({ resourceId: 2001, timeFrom: 1000, timeTo: 2000 });

      const body = new URLSearchParams(fetchMock.mock.calls[0]?.[1]?.body as string);
      const params = JSON.parse(body.get("params") as string);
      expect(params.timeFrom).toBe(1000);
      expect(params.timeTo).toBe(2000);
    });
  });

  describe("getDriverBindings()", () => {
    it("calls resource/get_driver_bindings", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({}), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      await sdk.drivers.getDriverBindings({ resourceId: 2001 });

      const body = new URLSearchParams(fetchMock.mock.calls[0]?.[1]?.body as string);
      expect(body.get("svc")).toBe("resource/get_driver_bindings");
    });

    it("passes optional filters", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({}), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      await sdk.drivers.getDriverBindings({
        resourceId: 2001,
        unitId: 101,
        driverId: 7,
        timeFrom: 1000,
        timeTo: 2000,
      });

      const body = new URLSearchParams(fetchMock.mock.calls[0]?.[1]?.body as string);
      const params = JSON.parse(body.get("params") as string);
      expect(params.unitId).toBe(101);
      expect(params.driverId).toBe(7);
      expect(params.timeFrom).toBe(1000);
      expect(params.timeTo).toBe(2000);
    });

    it("throws when Wialon returns malformed bindings payload", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ "7": "invalid" }), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      await expect(
        sdk.drivers.getDriverBindings({ resourceId: 2001 })
      ).rejects.toThrow("Wialon returned invalid binding events for driver");
    });
  });

  describe("bindUnitDriver()", () => {
    it("calls resource/bind_unit_driver with mode 1", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({}), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      await sdk.drivers.bindUnitDriver({ resourceId: 2001, unitId: 101, driverId: 7, time: 1700000000 });

      const body = new URLSearchParams(fetchMock.mock.calls[0]?.[1]?.body as string);
      expect(body.get("svc")).toBe("resource/bind_unit_driver");
      const params = JSON.parse(body.get("params") as string);
      expect(params.mode).toBe(1);
    });
  });

  describe("unbindUnitDriver()", () => {
    it("calls resource/bind_unit_driver with mode 0", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({}), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      await sdk.drivers.unbindUnitDriver({ resourceId: 2001, unitId: 101, driverId: 7, time: 1700000000 });

      const body = new URLSearchParams(fetchMock.mock.calls[0]?.[1]?.body as string);
      const params = JSON.parse(body.get("params") as string);
      expect(params.mode).toBe(0);
    });
  });

  describe("cleanupInterval()", () => {
    it("calls resource/cleanup_driver_interval", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({}), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      await sdk.drivers.cleanupInterval({
        resourceId: 2001,
        unitId: 101,
        driverId: 7,
        timeFrom: 1000,
        timeTo: 2000,
      });

      const body = new URLSearchParams(fetchMock.mock.calls[0]?.[1]?.body as string);
      expect(body.get("svc")).toBe("resource/cleanup_driver_interval");
    });

    it("passes cleanup mode when specified", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({}), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      await sdk.drivers.cleanupInterval({
        resourceId: 2001,
        unitId: 101,
        driverId: 7,
        timeFrom: 1000,
        timeTo: 2000,
        mode: 2,
      });

      const body = new URLSearchParams(fetchMock.mock.calls[0]?.[1]?.body as string);
      const params = JSON.parse(body.get("params") as string);
      expect(params.mode).toBe(2);
    });
  });
});

describe("DriversService composite ids", () => {
  function resourceWith(driverId: number) {
    return {
      items: [
        {
          id: 12,
          nm: "Resource",
          uacl: 0x200,
          drvrs: { [String(driverId)]: { id: driverId, n: "Driver" } },
        },
      ],
    };
  }

  it("packs the resource and driver ids into one number", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify(resourceWith(7)), { status: 200 })
      );
    const sdk = new WialonSdk({ fetch: fetchMock as typeof fetch });
    sdk.auth.useSession("sid-123");

    const [driver] = await sdk.drivers.list();

    expect(driver?.id).toBe(12000007);
    expect(driver?.resourceId).toBe(12);
    expect(driver?.originalDriverId).toBe(7);
  });

  it("refuses a driver id the encoding cannot keep unique", async () => {
    // Resource 12 + driver 1234567 and resource 121 + driver 234567 would both encode to
    // 121234567 — one driver's work silently filed under another's name.
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify(resourceWith(1234567)), { status: 200 })
      );
    const sdk = new WialonSdk({ fetch: fetchMock as typeof fetch });
    sdk.auth.useSession("sid-123");

    await expect(sdk.drivers.list()).rejects.toThrow(/cannot be encoded as a unique id/);
  });
});
