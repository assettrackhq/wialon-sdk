// ABOUTME: Types for Wialon native service intervals and maintenance registry events.
// ABOUTME: Backs the MaintenanceService (unit/update_service_interval, registry_maintenance_event).

/** A single native service interval stored on a unit (`si` map value). */
export interface WialonServiceInterval {
  /** Interval id, unique within the unit. */
  id: number;
  /** Name. */
  n: string;
  /** Free-text description (may carry an `ft[]` warning-window tag). */
  t: string;
  /** Interval mileage (km); 0 when the axis is not tracked. */
  im: number;
  /** Interval time (days); 0 when the axis is not tracked. */
  it: number;
  /** Interval engine hours (h); 0 when the axis is not tracked. */
  ie: number;
  /** Baseline mileage — last-service odometer, always km (same scale as the `cnm_km` counter). */
  pm: number;
  /** Baseline time — last-service timestamp (Unix seconds). */
  pt: number;
  /** Baseline engine hours — last-service engine hours (h, same scale as the `cneh` counter). */
  pe: number;
  /** Done count — how many times the interval has been serviced. */
  c?: number;
}

/** Wialon operation mode for `unit/update_service_interval`. */
export type ServiceIntervalCallMode = "create" | "update" | "delete";

/** Params for `unit/update_service_interval` (create / update / delete). */
export interface UpdateServiceIntervalParams {
  /** Target unit id. */
  itemId: number;
  /** Interval id; `0` when creating. */
  id: number;
  callMode: ServiceIntervalCallMode;
  /** Name (create/update). */
  n?: string;
  /** Description (create/update). */
  t?: string;
  /** Mileage threshold, km. */
  im?: number;
  /** Days threshold. */
  it?: number;
  /** Engine-hours threshold. */
  ie?: number;
  /** Last-service mileage baseline, km. */
  pm?: number;
  /** Last-service time baseline, UTC seconds. */
  pt?: number;
  /** Last-service engine-hours baseline. */
  pe?: number;
  /** Completed-service count. */
  c?: number;
}

/** Wialon response for a write: create/update → [id, interval]; delete → [id, null]. */
export type UpdateServiceIntervalResponse = [number, WialonServiceInterval | null];

/** A loaded message from `messages/load_interval` (registered events carry `tp:"evt"`). */
export interface WialonEventMessage {
  /** Message time, Unix seconds. */
  t: number;
  /** Message type — `"evt"` for registered events. */
  tp?: string;
  /** Event text / name (matches the registered event's `info`). */
  et?: string;
  [key: string]: unknown;
}

/** Params for `unit/registry_maintenance_event`. Wialon requires every field present. */
export interface RegistryMaintenanceEventParams {
  /** Target unit id. */
  itemId: number;
  /** Event date, UTC seconds. */
  date: number;
  /** Event kind/type label (Wialon `info`). */
  info: string;
  /** Free-text description. */
  description: string;
  /** Total cost. */
  cost: number;
  /** Duration, seconds. */
  duration: number;
  /** Location text. */
  location: string;
  /** Longitude. */
  x: number;
  /** Latitude. */
  y: number;
  /** Odometer at service, km (same scale as the `cnm` counter; Wialon rejects > 2 147 483). */
  mileage: number;
  /** Engine hours at service, hours (same scale as the `cneh` counter). */
  eh: number;
  /** Comma-separated interval names this event fulfils; empty when baselines are advanced explicitly. */
  done_svcs: string;
}
