import { describe, expect, it, vi } from "vitest";
import { WialonSdk, WialonSdkError } from "../src";

function createLoggedInSdk(fetchMock: ReturnType<typeof vi.fn>) {
  const sdk = new WialonSdk({ fetch: fetchMock as typeof fetch });
  sdk.auth.useSession("sid-123");
  return sdk;
}

/** Logs in through `token/login` so the GIS session id and user id are adopted like in production. */
async function createGisLoggedInSdk(fetchMock: ReturnType<typeof vi.fn>) {
  fetchMock.mockResolvedValueOnce(
    new Response(
      JSON.stringify({ eid: "sid-123", gis_sid: "gis-456", user: { id: 77, nm: "dispatcher" } }),
      { status: 200 }
    )
  );
  const sdk = new WialonSdk({ fetch: fetchMock as typeof fetch });
  await sdk.auth.loginWithToken({ token: "abc" });
  return sdk;
}

const mockResourceWithZones = {
  id: 5001,
  nm: "Test Resource",
  zl: {
    "1": { id: 1, n: "Zone A", d: "Description", t: 1, c: 100, p: [{ x: 18.2, y: 59.2 }] },
  },
  zg: {
    "1": { id: 1, n: "Zone Group A", d: "Group desc", zns: [1] },
  },
};

describe("GeofencesService", () => {
  describe("listResourcesWithZones()", () => {
    it("calls core/search_items for avl_resource", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ items: [mockResourceWithZones] }), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      await sdk.geofences.listResourcesWithZones();

      const body = new URLSearchParams(fetchMock.mock.calls[0]?.[1]?.body as string);
      expect(body.get("svc")).toBe("core/search_items");
      const params = JSON.parse(body.get("params") as string);
      expect(params.spec.itemsType).toBe("avl_resource");
      expect(params.force).toBe(1);
    });

    it("returns resources with zones", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ items: [mockResourceWithZones] }), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      const resources = await sdk.geofences.listResourcesWithZones();
      const first = resources[0];
      expect(first).toBeDefined();
      if (!first) {
        throw new Error("Expected at least one resource");
      }

      expect(resources).toHaveLength(1);
      expect(first.zl).toBeDefined();
      expect(first.zg).toBeDefined();
    });

    it("uses default flags when not specified", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ items: [] }), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      await sdk.geofences.listResourcesWithZones();

      const body = new URLSearchParams(fetchMock.mock.calls[0]?.[1]?.body as string);
      const params = JSON.parse(body.get("params") as string);
      expect(params.flags).toBe(0x00101001);
    });

    it("accepts custom flags override", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ items: [] }), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      await sdk.geofences.listResourcesWithZones(0xF);

      const body = new URLSearchParams(fetchMock.mock.calls[0]?.[1]?.body as string);
      const params = JSON.parse(body.get("params") as string);
      expect(params.flags).toBe(0xF);
    });
  });

  describe("getResource()", () => {
    it("calls core/search_item with resource id", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ item: mockResourceWithZones }), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      await sdk.geofences.getResource(5001);

      const body = new URLSearchParams(fetchMock.mock.calls[0]?.[1]?.body as string);
      expect(body.get("svc")).toBe("core/search_item");
      const params = JSON.parse(body.get("params") as string);
      expect(params.id).toBe(5001);
    });

    it("returns resource or undefined", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ item: mockResourceWithZones }), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      const resource = await sdk.geofences.getResource(5001);

      expect(resource?.id).toBe(5001);
    });

    it("returns undefined when resource not found", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({}), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      const resource = await sdk.geofences.getResource(9999);

      expect(resource).toBeUndefined();
    });
  });

  describe("geocode()", () => {
    it("calls gis_geocode endpoint", async () => {
      const geocodeResponse = [{ lat: 59.24, lon: 18.23, text: "Stockholm, Sweden" }];
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify(geocodeResponse), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      await sdk.geofences.geocode([{ lat: 59.24, lng: 18.23 }]);

      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining("gis_geocode"),
        expect.objectContaining({ method: "POST" })
      );
    });

    it("passes points as JSON in the POST body, not the URL", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify([]), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      await sdk.geofences.geocode([{ lat: 59.24, lng: 18.23 }, { lat: 55.75, lng: 37.62 }]);

      const call = fetchMock.mock.calls[0];
      expect(call).toBeDefined();
      if (!call) {
        throw new Error("Expected fetch to be called");
      }
      const url = call[0] as string;
      const init = call[1] as RequestInit;
      // Coordinates must NOT be in the URL (would overflow header limits → HTTP 431)
      expect(url).not.toContain("coords=");
      expect(String(init.body as URLSearchParams)).toContain("coords=");
    });

    it("passes custom flags in the body", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify([]), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      await sdk.geofences.geocode([{ lat: 59.24, lng: 18.23 }], "123456");

      const call = fetchMock.mock.calls[0];
      expect(call).toBeDefined();
      if (!call) {
        throw new Error("Expected fetch to be called");
      }
      const init = call[1] as RequestInit;
      expect(String(init.body as URLSearchParams)).toContain("flags=123456");
    });

    it("returns geocoded results", async () => {
      const geocodeResponse = [
        { lat: 59.24, lon: 18.23, text: "Stockholm" },
        { lat: 55.75, lon: 37.62, text: "Moscow" },
      ];
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify(geocodeResponse), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      const results = await sdk.geofences.geocode([
        { lat: 59.24, lng: 18.23 },
        { lat: 55.75, lng: 37.62 },
      ]);
      const first = results[0];
      expect(first).toBeDefined();
      if (!first) {
        throw new Error("Expected at least one geocoding result");
      }

      expect(results).toHaveLength(2);
      expect(first.text).toBe("Stockholm");
    });

    it("posts to the GIS host with the api host in the path", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify([]), { status: 200 })
      );
      const sdk = new WialonSdk({
        host: "https://hst-api.wialon.eu",
        fetch: fetchMock as typeof fetch,
      });
      sdk.auth.useSession("sid-123");

      await sdk.geofences.geocode([{ lat: 59.24, lng: 18.23 }]);

      expect(fetchMock.mock.calls[0]?.[0]).toBe(
        "https://geocode-maps.wialon.com/hst-api.wialon.eu/gis_geocode"
      );
    });

    it("sends the GIS session id and user id alongside the main session", async () => {
      const fetchMock = vi.fn();
      const sdk = await createGisLoggedInSdk(fetchMock);
      fetchMock.mockResolvedValueOnce(new Response(JSON.stringify([]), { status: 200 }));

      await sdk.geofences.geocode([{ lat: 59.24, lng: 18.23 }]);

      const body = new URLSearchParams(String(fetchMock.mock.calls[1]?.[1]?.body));
      expect(body.get("sid")).toBe("sid-123");
      expect(body.get("gis_sid")).toBe("gis-456");
      expect(body.get("uid")).toBe("77");
    });

    it("omits gis_sid and uid when the login did not return them", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify([]), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      await sdk.geofences.geocode([{ lat: 59.24, lng: 18.23 }]);

      const body = new URLSearchParams(String(fetchMock.mock.calls[0]?.[1]?.body));
      expect(body.get("sid")).toBe("sid-123");
      expect(body.has("gis_sid")).toBe(false);
      expect(body.has("uid")).toBe(false);
    });

    it("throws on a Wialon error body returned with HTTP 200", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ error: 1 }), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      const error = await sdk.geofences
        .geocode([{ lat: 59.24, lng: 18.23 }])
        .catch((thrown: unknown) => thrown);

      expect(error).toBeInstanceOf(WialonSdkError);
      expect((error as WialonSdkError).code).toBe(1);
      expect((error as WialonSdkError).service).toBe("gis_geocode");
    });

    it("returns an empty array when Wialon has no data for the coordinates", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ error: 1003 }), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      await expect(sdk.geofences.geocode([{ lat: 59.24, lng: 18.23 }])).resolves.toEqual([]);
    });

    it("rejects a non-array success body instead of casting it", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ unexpected: true }), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      const error = await sdk.geofences
        .geocode([{ lat: 59.24, lng: 18.23 }])
        .catch((thrown: unknown) => thrown);

      expect(error).toBeInstanceOf(WialonSdkError);
      expect((error as WialonSdkError).code).toBe(3);
    });

    it("normalizes geocode network errors as SDK errors", async () => {
      const fetchMock = vi.fn().mockRejectedValueOnce(new Error("socket hang up"));
      const sdk = createLoggedInSdk(fetchMock);

      await expect(
        sdk.geofences.geocode([{ lat: 59.24, lng: 18.23 }])
      ).rejects.toThrow('Network error while calling Wialon service "gis_geocode".');
    });

    it("throws when session is missing", () => {
      const sdk = new WialonSdk();
      expect(() => sdk.geofences.geocode([{ lat: 59.24, lng: 18.23 }])).toThrow("Wialon session is missing.");
    });
  });
});
