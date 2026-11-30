import { describe, expect, it, vi } from "vitest";
import { WialonSdk, WIALON_UNIT_DATA_FLAGS } from "../src";

describe("UnitsService", () => {
  it("uses base + last message/location flags in list()", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ items: [], totalItemsCount: 0 }), {
          status: 200,
        })
      );

    const sdk = new WialonSdk({ fetch: fetchMock as typeof fetch });
    sdk.setSessionId("sid-123");

    await sdk.units.list();

    const request = fetchMock.mock.calls[0]?.[1];
    const body = request?.body as URLSearchParams;
    const params = JSON.parse(body.get("params") ?? "{}") as { flags?: number };

    expect(params.flags).toBe(
      WIALON_UNIT_DATA_FLAGS.BASE |
        WIALON_UNIT_DATA_FLAGS.LAST_MESSAGE_AND_LOCATION
    );
  });

  it("calls unit/calc_last with itemIds payload", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify([{ i: 101, mileage: { value: 1234 } }]), {
          status: 200,
        })
      );

    const sdk = new WialonSdk({ fetch: fetchMock as typeof fetch });
    sdk.setSessionId("sid-123");

    await sdk.units.calcLast([101, 102]);

    const request = fetchMock.mock.calls[0]?.[1];
    const body = request?.body as URLSearchParams;

    expect(body.get("svc")).toBe("unit/calc_last");
    expect(body.get("params")).toContain('"itemIds":[101,102]');
  });

  it("ignores injected spec overrides in list()", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ items: [], totalItemsCount: 0 }), {
          status: 200,
        })
      );

    const sdk = new WialonSdk({ fetch: fetchMock as typeof fetch });
    sdk.setSessionId("sid-123");

    await sdk.units.list({
      spec: {
        itemsType: "avl_resource",
        propName: "sys_name",
        propValueMask: "*",
        sortType: "sys_name",
      },
      flags: 0x1,
    } as never);

    const request = fetchMock.mock.calls[0]?.[1];
    const body = request?.body as URLSearchParams;
    const params = JSON.parse(body.get("params") ?? "{}") as {
      spec?: { itemsType?: string };
      flags?: number;
    };

    expect(params.spec?.itemsType).toBe("avl_unit");
    expect(params.flags).toBe(0x1);
  });

  it('throws when search() is called with non-unit itemsType', async () => {
    const fetchMock = vi.fn();
    const sdk = new WialonSdk({ fetch: fetchMock as typeof fetch });
    sdk.setSessionId("sid-123");

    await expect(
      sdk.units.search({
        spec: {
          itemsType: "avl_resource",
          propName: "sys_name",
          propValueMask: "*",
          sortType: "sys_name",
        },
      })
    ).rejects.toThrow(
      'UnitsService.search() requires spec.itemsType to be "avl_unit".'
    );

    expect(fetchMock).not.toHaveBeenCalled();
  });
});
