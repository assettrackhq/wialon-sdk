import { describe, expect, it, vi } from "vitest";
import { WialonSdk, WIALON_UNIT_DATA_FLAGS } from "../src";

describe("CoreService", () => {
  it("applies default searchItems params", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ eid: "sid-123", user: { id: 1, nm: "Alice" } }), {
          status: 200,
        })
      );

    const sdk = new WialonSdk({ fetch: fetchMock as typeof fetch });
    sdk.setSessionId("sid-123");

    await sdk.core.searchItems({
      spec: {
        itemsType: "avl_unit",
        propName: "sys_name",
        propValueMask: "*",
        sortType: "sys_name",
      },
    });

    const request = fetchMock.mock.calls[0]?.[1];
    const body = request?.body as URLSearchParams;
    const params = JSON.parse(body.get("params") ?? "{}") as {
      force?: number;
      flags?: number;
      from?: number;
      to?: number;
    };

    expect(params.force).toBe(1);
    expect(params.flags).toBe(0x1);
    expect(params.from).toBe(0);
    expect(params.to).toBe(0);
  });

  it("allows caller flags to override searchItems defaults", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ eid: "sid-123", user: { id: 1, nm: "Alice" } }), {
          status: 200,
        })
      );

    const sdk = new WialonSdk({ fetch: fetchMock as typeof fetch });
    sdk.setSessionId("sid-123");

    await sdk.core.searchItems({
      spec: {
        itemsType: "avl_unit",
        propName: "sys_name",
        propValueMask: "*",
        sortType: "sys_name",
      },
      flags:
        WIALON_UNIT_DATA_FLAGS.BASE |
        WIALON_UNIT_DATA_FLAGS.LAST_MESSAGE_AND_LOCATION,
    });

    const request = fetchMock.mock.calls[0]?.[1];
    const body = request?.body as URLSearchParams;
    const params = JSON.parse(body.get("params") ?? "{}") as { flags?: number };

    expect(params.flags).toBe(
      WIALON_UNIT_DATA_FLAGS.BASE |
        WIALON_UNIT_DATA_FLAGS.LAST_MESSAGE_AND_LOCATION
    );
  });

  it("wraps the core/batch call list in Wialon's params envelope", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify([{}]), {
          status: 200,
        })
      );

    const sdk = new WialonSdk({ fetch: fetchMock as typeof fetch });
    sdk.setSessionId("sid-123");

    await sdk.core.batch([
      {
        svc: "core/search_item",
        params: { id: 123, flags: 0x1 },
      },
    ]);

    const request = fetchMock.mock.calls[0]?.[1];
    const body = request?.body as URLSearchParams;
    const parsed = JSON.parse(body.get("params") ?? "{}") as {
      params: Array<{ svc: string }>;
      flags: number;
    };

    expect(Array.isArray(parsed.params)).toBe(true);
    expect(parsed.flags).toBe(0);
    expect(parsed.params[0]?.svc).toBe("core/search_item");
  });

  it("uses search_item default flags and supports overrides", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ item: { id: 101 } }), {
          status: 200,
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ item: { id: 101 } }), {
          status: 200,
        })
      );

    const sdk = new WialonSdk({ fetch: fetchMock as typeof fetch });
    sdk.setSessionId("sid-123");

    await sdk.core.searchItem(101);
    await sdk.core.searchItem(101, 0x401);

    const firstBody = new URLSearchParams(fetchMock.mock.calls[0]?.[1]?.body as string);
    const firstParams = JSON.parse(firstBody.get("params") ?? "{}") as { flags?: number };
    expect(firstParams.flags).toBe(0x1);

    const secondBody = new URLSearchParams(fetchMock.mock.calls[1]?.[1]?.body as string);
    const secondParams = JSON.parse(secondBody.get("params") ?? "{}") as { flags?: number };
    expect(secondParams.flags).toBe(0x401);
  });

  it("maps setSessionProperty(name, value) to prop_name/prop_value", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({}), {
          status: 200,
        })
      );

    const sdk = new WialonSdk({ fetch: fetchMock as typeof fetch });
    sdk.setSessionId("sid-123");

    await sdk.core.setSessionProperty("long_values", 1);

    const body = new URLSearchParams(fetchMock.mock.calls[0]?.[1]?.body as string);
    expect(body.get("svc")).toBe("core/set_session_property");
    const params = JSON.parse(body.get("params") ?? "{}") as {
      prop_name?: string;
      prop_value?: string | number;
    };

    expect(params.prop_name).toBe("long_values");
    expect(params.prop_value).toBe(1);
  });
});
