import { WialonService } from "../core/WialonService";
import type { WialonBatchError } from "../types/common";
import type { WialonEventsLoadResponse } from "../types/events";
import type {
  WialonTripBatchUpdateResponse,
  WialonTripLoadPayload,
  WialonTripNoteUpdatePayload,
  WialonTripRecord,
  WialonTripStatusUpdatePayload,
  WialonUpdateEventDataResponse,
} from "../types/trips";
import { buildBatchParams } from "../utils/batch";
import {
  buildNoteBatchCalls,
  buildNoteUpdatePayload,
  buildStatusBatchCalls,
  buildStatusUpdatePayload,
} from "../utils/tripUpdates";

function buildTripLoadParams(payload: WialonTripLoadPayload) {
  return {
    itemId: payload.unitId,
    ivalType: 1,
    timeFrom: payload.timeFrom,
    timeTo: payload.timeTo,
    selector: {
      timeFrom: payload.timeFrom,
      timeTo: payload.timeTo,
      detalization: payload.detalization ?? 239,
      expr: "*",
    },
    detectors: [
      { type: "trips", filter1: 0 },
      ...(payload.includeCounters ? [{ type: "counters", filter1: 0 }] : []),
    ],
    measure: 0,
  };
}

export class TripsService extends WialonService {
  /**
   * Loads trips for a single unit using `events/load`.
   *
   * Payload: unit id, unix range and optional detalization.
   * Returns: Wialon `events/load` response where `selector.trips["0"]` contains trip buckets.
   *
   * @example
   * const trips = await sdk.trips.load({ unitId: 101, timeFrom, timeTo });
   */
  load(
    payload: WialonTripLoadPayload
  ): Promise<WialonEventsLoadResponse<WialonTripRecord>> {
    return this.call("events/load", buildTripLoadParams(payload));
  }

  /**
   * Loads trips for multiple units in one `core/batch` call.
   *
   * Payload: array of the same descriptors accepted by `load`.
   * Returns: array pairing each unit id with the batch response at the same index. A unit with no
   * data for the interval yields `{ error: 1003 }` — narrow with `isBatchError` before reading it.
   *
   * @example
   * const trips = await sdk.trips.loadMany([{ unitId: 101, timeFrom, timeTo }]);
   */
  async loadMany(
    payloads: WialonTripLoadPayload[]
  ): Promise<
    Array<{
      unitId: number;
      response: WialonEventsLoadResponse<WialonTripRecord> | WialonBatchError | undefined;
    }>
  > {
    const responses = await this.call<
      Array<WialonEventsLoadResponse<WialonTripRecord> | WialonBatchError>
    >(
      "core/batch",
      buildBatchParams(
        payloads.map((payload) => ({
          svc: "events/load",
          params: buildTripLoadParams(payload),
        }))
      )
    );

    return payloads.map((payload, index) => ({
      unitId: payload.unitId,
      response: responses[index],
    }));
  }

  /**
   * Updates the business/personal status of a single trip.
   *
   * Payload: unit id, unix range, new `status`, optional existing params and audit metadata.
   * Returns: raw `unit/update_event_data` response.
   *
   * @example
   * await sdk.trips.updateStatus({ unitId: 101, timeFrom, timeTo, status: "Business" });
   */
  updateStatus(
    payload: WialonTripStatusUpdatePayload
  ): Promise<WialonUpdateEventDataResponse> {
    return this.call("unit/update_event_data", buildStatusUpdatePayload(payload));
  }

  /**
   * Updates the note field of a single trip.
   *
   * Payload: unit id, unix range, `note`, optional existing params and audit metadata.
   * Returns: raw `unit/update_event_data` response.
   *
   * @example
   * await sdk.trips.updateNote({ unitId: 101, timeFrom, timeTo, note: "Customer delivery" });
   */
  updateNote(
    payload: WialonTripNoteUpdatePayload
  ): Promise<WialonUpdateEventDataResponse> {
    return this.call("unit/update_event_data", buildNoteUpdatePayload(payload));
  }

  /**
   * Batch-updates trip statuses through `core/batch`.
   *
   * Payload: array of `updateStatus` descriptors.
   * Returns: Wialon batch response in the same order as the input array.
   *
   * @example
   * await sdk.trips.batchUpdateStatuses([{ unitId: 101, timeFrom, timeTo, status: "Personal" }]);
   */
  batchUpdateStatuses(
    payloads: WialonTripStatusUpdatePayload[]
  ): Promise<WialonTripBatchUpdateResponse> {
    return this.call("core/batch", buildBatchParams(buildStatusBatchCalls(payloads)));
  }

  /**
   * Batch-updates trip notes through `core/batch`.
   *
   * Payload: array of `updateNote` descriptors.
   * Returns: Wialon batch response in the same order as the input array.
   *
   * @example
   * await sdk.trips.batchUpdateNotes([{ unitId: 101, timeFrom, timeTo, note: "Late arrival" }]);
   */
  batchUpdateNotes(
    payloads: WialonTripNoteUpdatePayload[]
  ): Promise<WialonTripBatchUpdateResponse> {
    return this.call("core/batch", buildBatchParams(buildNoteBatchCalls(payloads)));
  }
}
