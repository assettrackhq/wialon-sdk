import { WialonService } from "../core/WialonService";
import type { WialonBatchError, WialonBatchResponse } from "../types/common";
import type {
  WialonEventsLoadRequest,
  WialonEventsLoadResponse,
} from "../types/events";
import { buildBatchParams } from "../utils/batch";

export class EventsService extends WialonService {
  /**
   * Loads detector data with the `events/load` API.
   *
   * Payload: full `events/load` request including selector and detector list.
   * Returns: raw Wialon events payload with `events`, `states`, `selector` and `summary`.
   *
   * @example
   * const result = await sdk.events.load({
   *   itemId: 12345,
   *   ivalType: 1,
   *   timeFrom,
   *   timeTo,
   *   selector: { timeFrom, timeTo, detalization: 239, expr: "*" },
   *   detectors: [{ type: "trips", filter1: 0 }],
   *   measure: 0,
   * });
   */
  load<TBucket = unknown>(
    request: WialonEventsLoadRequest
  ): Promise<WialonEventsLoadResponse<TBucket>> {
    return this.call("events/load", request);
  }

  /**
   * Executes multiple `events/load` calls via `core/batch`.
   *
   * Payload: array of Wialon `events/load` request objects.
   * Returns: batch response preserving the original order. A unit with no data for the interval
   * comes back as `{ error: 1003 }` in its own position — narrow with `isBatchError`.
   *
   * @example
   * const batch = await sdk.events.loadMany([requestA, requestB]);
   */
  loadMany<TBucket = unknown>(
    requests: WialonEventsLoadRequest[]
  ): Promise<WialonBatchResponse<WialonEventsLoadResponse<TBucket> | WialonBatchError>> {
    return this.call(
      "core/batch",
      buildBatchParams(
        requests.map((request) => ({ svc: "events/load", params: request }))
      )
    );
  }
}
