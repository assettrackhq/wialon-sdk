export type WialonEventDetectorType =
  | "trips"
  | "lls"
  | "ev"
  | "speedings"
  | "counters"
  | "eco_driving"
  | "health_check";

export interface WialonEventsDetector {
  type: WialonEventDetectorType;
  filter1: number;
}

export interface WialonEventsSelector {
  timeFrom: number;
  timeTo: number;
  detalization: number;
  expr: string;
  [key: string]: unknown;
}

export interface WialonEventsLoadRequest {
  itemId: number;
  ivalType: 1;
  timeFrom: number;
  timeTo: number;
  selector: WialonEventsSelector;
  detectors: WialonEventsDetector[];
  measure: 0;
  [key: string]: unknown;
}

export interface WialonEventsLoadResponse<TBucket = unknown> {
  events: Record<string, Record<string, number>>;
  states?: Record<string, { updateTime: number }>;
  selector?: Record<string, Record<string, TBucket[]>>;
  summary?: Record<string, unknown>;
  error?: number;
}
