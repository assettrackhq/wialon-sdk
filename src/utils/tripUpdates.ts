import type { WialonBatchCall } from "../types/common";
import type {
  WialonTripNoteUpdatePayload,
  WialonTripParams,
  WialonTripStatusUpdatePayload,
  WialonUpdateEventDataRequest,
} from "../types/trips";

function createBaseParams(
  existingParams: WialonTripParams | undefined,
  userName: string | undefined,
  changedAt: number | undefined
): WialonTripParams {
  return {
    ...(existingParams ?? {}),
    ...(userName ? { un: userName } : {}),
    tc: changedAt ?? Math.floor(Date.now() / 1000),
  };
}

export function buildStatusUpdatePayload(
  payload: WialonTripStatusUpdatePayload
): WialonUpdateEventDataRequest {
  return {
    itemId: payload.unitId,
    eventType: "trips",
    ivalType: 1,
    ivalFrom: payload.timeFrom,
    ivalTo: payload.timeTo,
    params: {
      ...createBaseParams(payload.existingParams, payload.userName, payload.changedAt),
      ui_text: payload.status,
    },
  };
}

export function buildNoteUpdatePayload(
  payload: WialonTripNoteUpdatePayload
): WialonUpdateEventDataRequest {
  return {
    itemId: payload.unitId,
    eventType: "trips",
    ivalType: 1,
    ivalFrom: payload.timeFrom,
    ivalTo: payload.timeTo,
    params: {
      ...createBaseParams(payload.existingParams, payload.userName, payload.changedAt),
      nt: payload.note,
    },
  };
}

export function buildStatusBatchCalls(
  payloads: WialonTripStatusUpdatePayload[]
): WialonBatchCall<WialonUpdateEventDataRequest>[] {
  return payloads.map((payload) => ({
    svc: "unit/update_event_data",
    params: buildStatusUpdatePayload(payload),
  }));
}

export function buildNoteBatchCalls(
  payloads: WialonTripNoteUpdatePayload[]
): WialonBatchCall<WialonUpdateEventDataRequest>[] {
  return payloads.map((payload) => ({
    svc: "unit/update_event_data",
    params: buildNoteUpdatePayload(payload),
  }));
}
