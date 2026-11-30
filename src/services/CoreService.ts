import type {
  WialonBatchCall,
  WialonBatchError,
  WialonBatchResponse,
  WialonSearchItemResponse,
  WialonSearchItemsRequest,
  WialonSearchItemsResponse,
} from "../types/common";
import { WialonService } from "../core/WialonService";
import { buildBatchParams } from "../utils/batch";

export class CoreService extends WialonService {
  /**
   * Executes any authenticated Wialon method without adding extra abstraction.
   *
   * Payload: the `params` object that the target Wialon service expects.
   * Returns: the raw JSON response typed as `TResponse`.
   *
   * @example
   * const profile = await sdk.core.call("core/search_item", { id: 123, flags: 0x2 });
   */
  call<TResponse>(
    service: string,
    params: object | unknown[] = {}
  ): Promise<TResponse> {
    return super.call<TResponse>(service, params);
  }

  /**
   * Executes multiple Wialon requests through `core/batch`.
   *
   * Payload: array of `{ svc, params }` descriptors in Wialon's batch format.
   * Returns: batch response preserving the original call order. Entries Wialon could not execute
   * come back as `{ error }` in their own position — narrow with `isBatchError` before use.
   *
   * @example
   * const batch = await sdk.core.batch([
   *   { svc: "core/search_item", params: { id: 1, flags: 0x1 } },
   *   { svc: "core/search_item", params: { id: 2, flags: 0x1 } },
   * ]);
   */
  batch<TResponse>(
    calls: WialonBatchCall[],
    flags = 0
  ): Promise<WialonBatchResponse<TResponse | WialonBatchError>> {
    return super.call<WialonBatchResponse<TResponse | WialonBatchError>>(
      "core/batch",
      buildBatchParams(calls, flags)
    );
  }

  /**
   * Searches multiple items using `core/search_items`.
   *
   * Payload: Wialon search spec with flags and pagination.
   * Returns: typed list of matching items plus pagination metadata.
   *
   * @example
   * const units = await sdk.core.searchItems<WialonUnit>({
   *   spec: { itemsType: "avl_unit", propName: "sys_name", propValueMask: "*", sortType: "sys_name" },
   *   flags: 0x1,
   * });
   */
  searchItems<TItem>(
    request: WialonSearchItemsRequest
  ): Promise<WialonSearchItemsResponse<TItem>> {
    const normalized: WialonSearchItemsRequest = {
      force: 1,
      flags: 0x1,
      from: 0,
      to: 0,
      ...request,
    };
    return super.call<WialonSearchItemsResponse<TItem>>("core/search_items", normalized);
  }

  /**
   * Loads a single item by id using `core/search_item`.
   *
   * Payload: Wialon item id plus flags describing which fields to load.
   * Returns: object with `item` field or `undefined` when Wialon returns nothing.
   *
   * @example
   * const unit = await sdk.core.searchItem<WialonUnit>(12345, 0x401);
   */
  searchItem<TItem>(
    id: number,
    flags = 0x1
  ): Promise<WialonSearchItemResponse<TItem>> {
    return super.call<WialonSearchItemResponse<TItem>>("core/search_item", { id, flags });
  }

  /**
   * Sets a session property through `core/set_session_property`.
   *
   * Payload: property name and value accepted by the Wialon session.
   * Returns: `void` when the request succeeds.
   *
   * @example
   * await sdk.core.setSessionProperty("long_values", 1);
   */
  async setSessionProperty(name: string, value: string | number): Promise<void> {
    await super.call("core/set_session_property", { prop_name: name, prop_value: value });
  }
}
