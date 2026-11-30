import { describe, expect, it, vi } from "vitest";
import { WialonSdk } from "../src";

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

const mockFile = { n: "M_20240101.DDD", s: 4096, ct: 1700000000 };

describe("FilesService", () => {
  describe("listTachoResources()", () => {
    it("searches resources with the drivers flag", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ items: [{ id: 5001, nm: "Fleet" }] }), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      const response = await sdk.files.listTachoResources();

      expect(bodyOf(fetchMock).get("svc")).toBe("core/search_items");
      const params = paramsOf(fetchMock);
      expect(params.spec.itemsType).toBe("avl_resource");
      // BASE | DRIVERS
      expect(params.flags).toBe(0x1 | 0x100);
      expect(response.items?.[0]?.id).toBe(5001);
    });
  });

  describe("listFiles()", () => {
    it("defaults to the tachograph storage path and lets the caller override", async () => {
      const fetchMock = vi
        .fn()
        .mockImplementation(() =>
          Promise.resolve(new Response(JSON.stringify([mockFile]), { status: 200 }))
        );
      const sdk = createLoggedInSdk(fetchMock);

      await sdk.files.listFiles({ itemId: 5001 });
      await sdk.files.listFiles({ itemId: 5001, path: "/custom/", recursive: 1 });

      const defaults = paramsOf(fetchMock, 0);
      expect(bodyOf(fetchMock).get("svc")).toBe("file/list");
      expect(defaults.storageType).toBe(2);
      expect(defaults.path).toBe("/tachograph/");
      expect(defaults.mask).toBe("*");

      const overridden = paramsOf(fetchMock, 1);
      expect(overridden.path).toBe("/custom/");
      expect(overridden.recursive).toBe(1);
    });
  });

  describe("listTachoFiles()", () => {
    it("returns without a request when there are no resources", async () => {
      const fetchMock = vi.fn();
      const sdk = createLoggedInSdk(fetchMock);

      await expect(sdk.files.listTachoFiles([])).resolves.toEqual([]);
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it("packs one file/list per resource into Wialon's core/batch envelope", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify([[mockFile], []]), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      await sdk.files.listTachoFiles([5001, 5002]);

      expect(bodyOf(fetchMock).get("svc")).toBe("core/batch");
      const parsed = paramsOf(fetchMock);
      expect(parsed.flags).toBe(0);
      expect(parsed.params).toHaveLength(2);
      expect(parsed.params[0].svc).toBe("file/list");
      expect(parsed.params[0].params.itemId).toBe(5001);
      expect(parsed.params[0].params.path).toBe("/tachograph/");
      expect(parsed.params[1].params.itemId).toBe(5002);
    });

    it("keeps results aligned with the requested resources", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify([[mockFile], []]), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      const result = await sdk.files.listTachoFiles([5001, 5002]);

      expect(result).toEqual([
        { resourceId: 5001, files: [mockFile] },
        { resourceId: 5002, files: [] },
      ]);
    });

    it("reports a failed batch entry as an error on that resource only", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify([{ error: 7 }, [mockFile]]), { status: 200 })
      );
      const sdk = createLoggedInSdk(fetchMock);

      const result = await sdk.files.listTachoFiles([5001, 5002]);

      expect(result[0]).toEqual({ resourceId: 5001, files: [], error: 7 });
      expect(result[1]?.error).toBeUndefined();
      expect(result[1]?.files).toHaveLength(1);
    });
  });

  describe("file storage writes", () => {
    it("creates and removes storage entries through the matching Wialon service", async () => {
      const fetchMock = vi
        .fn()
        .mockImplementation(() =>
          Promise.resolve(new Response(JSON.stringify({}), { status: 200 }))
        );
      const sdk = createLoggedInSdk(fetchMock);
      const payload = { itemId: 101, storageType: 1, path: "/maintenance/" };

      await sdk.files.makeDir(payload);
      await sdk.files.removeFile({ ...payload, path: "/maintenance/receipt.pdf" });
      await sdk.files.removeDir(payload);

      expect(bodyOf(fetchMock, 0).get("svc")).toBe("file/mkdir");
      expect(paramsOf(fetchMock, 0).path).toBe("/maintenance/");
      expect(bodyOf(fetchMock, 1).get("svc")).toBe("file/rm");
      expect(paramsOf(fetchMock, 1).path).toBe("/maintenance/receipt.pdf");
      expect(bodyOf(fetchMock, 2).get("svc")).toBe("file/rmdir");
    });

    it("issues every remove — deleting the same path twice is two requests", async () => {
      const fetchMock = vi
        .fn()
        .mockImplementation(() =>
          Promise.resolve(new Response(JSON.stringify({}), { status: 200 }))
        );
      const sdk = createLoggedInSdk(fetchMock);
      const payload = { itemId: 101, storageType: 1, path: "/maintenance/receipt.pdf" };

      await Promise.all([sdk.files.removeFile(payload), sdk.files.removeFile(payload)]);

      expect(fetchMock).toHaveBeenCalledTimes(2);
    });
  });
});
