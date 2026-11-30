import { WialonService } from "../core/WialonService";
import type { WialonBatchResponse } from "../types/common";
import type {
  WialonCustomPropertiesResponse,
  WialonUpdateCustomPropertyPayload,
} from "../types/properties";
import { buildBatchParams } from "../utils/batch";

export class PropertiesService extends WialonService {
  /**
   * Reads custom properties of an item by loading it with `flags = 0x2`.
   *
   * Payload: Wialon item id.
   * Returns: raw custom properties map or `undefined` when the item has none.
   *
   * @example
   * const properties = await sdk.properties.readCustomProperties(123);
   */
  async readCustomProperties(itemId: number): Promise<Record<string, string> | undefined> {
    const response = await this.call<{ item?: WialonCustomPropertiesResponse }>(
      "core/search_item",
      { id: itemId, flags: 0x2 }
    );
    return response.item?.prp;
  }

  /**
   * Writes a single custom property through `item/update_custom_property`.
   *
   * Payload: item id, property name and string value.
   * Returns: `void`.
   *
   * @example
   * await sdk.properties.updateCustomProperty({ itemId: 123, name: "app.theme", value: "dark" });
   */
  async updateCustomProperty(payload: WialonUpdateCustomPropertyPayload): Promise<void> {
    await this.call("item/update_custom_property", payload);
  }

  /**
   * Writes several custom properties in one `core/batch` call.
   *
   * Payload: array of the same descriptors accepted by `updateCustomProperty`.
   * Returns: raw batch response for low-level inspection. A write Wialon rejected comes back as
   * `{ error }` in its own position — narrow with `isBatchError`.
   *
   * @example
   * await sdk.properties.updateCustomProperties([
   *   { itemId: 123, name: "app.theme", value: "dark" },
   *   { itemId: 123, name: "app.locale", value: "en" },
   * ]);
   */
  updateCustomProperties(
    payloads: WialonUpdateCustomPropertyPayload[]
    // Each entry is either the write's own (empty) result or a `{ error }`; `unknown` covers
    // both, and a union with it would collapse to `unknown` anyway.
  ): Promise<WialonBatchResponse<unknown>> {
    return this.call(
      "core/batch",
      buildBatchParams(
        payloads.map((payload) => ({
          svc: "item/update_custom_property",
          params: payload,
        }))
      )
    );
  }
}
