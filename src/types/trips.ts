import type { WialonBatchResponse } from "./common";

export type WialonTripStatus = "Business" | "Personal" | "";

export interface WialonTripParams {
  ui_text?: WialonTripStatus;
  un?: string;
  tc?: number;
  nt?: string;
  driver_name?: string;
  driver_code?: string;
  [key: string]: string | number | undefined;
}

export interface WialonTripPoint {
  t: number;
  x: number;
  y: number;
}

export interface WialonTripRecord {
  from: WialonTripPoint;
  to: WialonTripPoint;
  distance?: number;
  avg_speed?: number;
  max_speed?: number;
  odometer?: number;
  p?: WialonTripParams;
}

export interface WialonTripLoadPayload {
  unitId: number;
  timeFrom: number;
  timeTo: number;
  detalization?: number;
  includeCounters?: boolean;
}

export interface WialonUpdateTripPayload {
  unitId: number;
  timeFrom: number;
  timeTo: number;
  existingParams?: WialonTripParams;
}

export interface WialonTripStatusUpdatePayload extends WialonUpdateTripPayload {
  status: WialonTripStatus;
  userName?: string;
  changedAt?: number;
}

export interface WialonTripNoteUpdatePayload extends WialonUpdateTripPayload {
  note: string;
  userName?: string;
  changedAt?: number;
}

export interface WialonUpdateEventDataRequest {
  itemId: number;
  eventType: "trips";
  ivalType: 1;
  ivalFrom: number;
  ivalTo: number;
  params: WialonTripParams;
}

export interface WialonUpdateEventDataResponse {
  error?: number;
  [key: string]: unknown;
}

export type WialonTripBatchUpdateResponse =
  WialonBatchResponse<WialonUpdateEventDataResponse>;
