import { describe, expect, it, vi } from "vitest";
import { WialonSdk } from "../src";

function createLoggedInSdk(fetchMock: ReturnType<typeof vi.fn>) {
  const sdk = new WialonSdk({ fetch: fetchMock as typeof fetch });
  sdk.auth.useSession("sid-123");
  return sdk;
}

describe("PropertiesService", () => {
  describe("readCustomProperties()", () => {
    it("calls core/search_item with flags=0x2", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ item: { prp: { "key": "value" } } }), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      await sdk.properties.readCustomProperties(123);

      const body = new URLSearchParams(fetchMock.mock.calls[0]?.[1]?.body as string);
      expect(body.get("svc")).toBe("core/search_item");
      const params = JSON.parse(body.get("params") as string);
      expect(params.id).toBe(123);
      expect(params.flags).toBe(0x2);
    });

    it("returns custom properties from item", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ item: { prp: { "theme": "dark", "lang": "en" } } }), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      const props = await sdk.properties.readCustomProperties(123);

      expect(props).toEqual({ "theme": "dark", "lang": "en" });
    });

    it("returns undefined when item has no properties", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ item: {} }), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      const props = await sdk.properties.readCustomProperties(123);

      expect(props).toBeUndefined();
    });

    it("returns undefined when item is missing", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({}), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      const props = await sdk.properties.readCustomProperties(123);

      expect(props).toBeUndefined();
    });
  });

  describe("updateCustomProperty()", () => {
    it("calls item/update_custom_property", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({}), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      await sdk.properties.updateCustomProperty({ itemId: 123, name: "theme", value: "dark" });

      const body = new URLSearchParams(fetchMock.mock.calls[0]?.[1]?.body as string);
      expect(body.get("svc")).toBe("item/update_custom_property");
      const params = JSON.parse(body.get("params") as string);
      expect(params.itemId).toBe(123);
      expect(params.name).toBe("theme");
      expect(params.value).toBe("dark");
    });
  });

  describe("updateCustomProperties()", () => {
    it("calls core/batch with multiple update requests", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify([{ error: 0 }, { error: 0 }]), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      await sdk.properties.updateCustomProperties([
        { itemId: 123, name: "theme", value: "dark" },
        { itemId: 123, name: "lang", value: "en" },
      ]);

      const body = new URLSearchParams(fetchMock.mock.calls[0]?.[1]?.body as string);
      expect(body.get("svc")).toBe("core/batch");
      const parsed = JSON.parse(body.get("params") as string);
      expect(parsed.flags).toBe(0);
      expect(parsed.params).toHaveLength(2);
      expect(parsed.params[0].svc).toBe("item/update_custom_property");
      expect(parsed.params[0].params.name).toBe("theme");
      expect(parsed.params[1].params.name).toBe("lang");
    });
  });
});
