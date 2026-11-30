import { WialonService } from "../core/WialonService";
import { WialonSdkError } from "../errors/WialonSdkError";
import {
  WIALON_UNIT_DATA_FLAGS,
  type WialonSearchItemsRequest,
  type WialonSearchItemsResponse,
} from "../types/common";
import type { WialonCalcLastUnitResult, WialonUnit } from "../types/units";

const UNIT_SEARCH_SPEC = {
  itemsType: "avl_unit",
  propName: "sys_name",
  propValueMask: "*",
  sortType: "sys_name",
} as const;

function validateUnitSearchRequest(
  request: WialonSearchItemsRequest
): WialonSearchItemsRequest {
  if (
    !request.spec ||
    request.spec.itemsType !== UNIT_SEARCH_SPEC.itemsType
  ) {
    throw new WialonSdkError(
      'UnitsService.search() requires spec.itemsType to be "avl_unit".',
      {
        code: 4,
        service: "core/search_items",
      }
    );
  }

  return request;
}

export class UnitsService extends WialonService {
  /**
   * Lists available units with a sensible default search query.
   *
   * Payload: optional flags and pagination overrides.
   * Returns: Wialon search response containing typed units.
   *
   * @example
   * const units = await sdk.units.list({ flags: 0x401 });
   */
  list(
    overrides: Omit<WialonSearchItemsRequest, "spec"> = {}
  ): Promise<WialonSearchItemsResponse<WialonUnit>> {
    const { spec: _ignoredSpec, ...requestOverrides } = overrides as Omit<
      WialonSearchItemsRequest,
      "spec"
    > & { spec?: unknown };

    return this.search({
      ...requestOverrides,
      spec: { ...UNIT_SEARCH_SPEC },
      force: requestOverrides.force ?? 1,
      flags:
        requestOverrides.flags ??
        (WIALON_UNIT_DATA_FLAGS.BASE |
          WIALON_UNIT_DATA_FLAGS.LAST_MESSAGE_AND_LOCATION),
      from: requestOverrides.from ?? 0,
      to: requestOverrides.to ?? 0,
    });
  }

  /**
   * Performs a custom unit search through `core/search_items`.
   *
   * Payload: full Wialon search request.
   * Returns: typed search response with items and metadata.
   *
   * @example
   * const matching = await sdk.units.search({
   *   spec: { itemsType: "avl_unit", propName: "sys_name", propValueMask: "Truck*", sortType: "sys_name" },
   *   flags: 0x401,
   * });
   */
  async search(
    request: WialonSearchItemsRequest
  ): Promise<WialonSearchItemsResponse<WialonUnit>> {
    return this.call("core/search_items", validateUnitSearchRequest(request));
  }

  /**
   * Loads a single unit by id through `core/search_item`.
   *
   * Payload: unit id and optional Wialon flags.
   * Returns: the typed unit or `undefined` if Wialon returns no item.
   *
   * @example
   * const unit = await sdk.units.getById(12345, 0x401);
   */
  async getById(id: number, flags = 0x1): Promise<WialonUnit | undefined> {
    const response = await this.call<{ item?: WialonUnit }>("core/search_item", { id, flags });
    return response.item;
  }

  /**
   * Loads the latest counters, position and sensor values for one or more units.
   *
   * Payload: array of unit ids in the `itemIds` field accepted by `unit/calc_last`.
   * Returns: one result object per requested unit with mileage, engine hours, position and sensors.
   *
   * @example
   * const counters = await sdk.units.calcLast([101, 102, 103]);
   */
  calcLast(unitIds: number[]): Promise<WialonCalcLastUnitResult[]> {
    return this.call("unit/calc_last", { itemIds: unitIds });
  }
}
