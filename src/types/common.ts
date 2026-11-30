export const WIALON_ERROR_CODES = {
  INVALID_SESSION: 1,
  INVALID_SERVICE: 2,
  INVALID_RESULT: 3,
  INVALID_INPUT: 4,
  ERROR_PERFORMING_REQUEST: 5,
  UNKNOWN_ERROR: 6,
  ACCESS_DENIED: 7,
  INVALID_USER_NAME_OR_PASSWORD: 8,
  AUTH_SERVER_UNAVAILABLE: 9,
  CONCURRENT_REQUEST_LIMIT: 10,
  PASSWORD_RESET_REQUIRED: 11,
  BILLING_ERROR: 1001,
  NO_MESSAGES: 1002,
  NO_DATA_FOR_INTERVAL: 1003,
  DEVICE_BLOCKED: 1004,
  NETWORK_ERROR: -1,
} as const;

export const WIALON_UNIT_DATA_FLAGS = {
  BASE: 0x00000001,
  CUSTOM_PROPERTIES: 0x00000002,
  BILLING_INFORMATION: 0x00000004,
  CUSTOM_FIELDS: 0x00000008,
  IMAGE: 0x00000010,
  MESSAGES: 0x00000020,
  GUID: 0x00000040,
  ADMINISTRATIVE_FIELDS: 0x00000080,
  ADVANCED_PROPERTIES: 0x00000100,
  AVAILABLE_COMMANDS: 0x00000200,
  LAST_MESSAGE_AND_LOCATION: 0x00000400,
  DRIVER_CODE: 0x00000800,
  SENSORS: 0x00001000,
  COUNTERS: 0x00002000,
  ROUTES: 0x00004000,
  MAINTENANCE: 0x00008000,
  TRIP_AND_FUEL_SETTINGS: 0x00020000,
  COMMAND_DEFINITIONS: 0x00080000,
  MESSAGE_PARAMETERS: 0x00100000,
  CONNECTION_STATE: 0x00200000,
  LOCATION: 0x00400000,
  PROFILE_PROPERTIES: 0x00800000,
  TASKS: 0x01000000,
} as const;

export const WIALON_RESOURCE_DATA_FLAGS = {
  BASE: 0x00000001,
  CUSTOM_PROPERTIES: 0x00000002,
  BILLING_INFORMATION: 0x00000004,
  CUSTOM_FIELDS: 0x00000008,
  MESSAGES: 0x00000020,
  GUID: 0x00000040,
  ADMINISTRATIVE_FIELDS: 0x00000080,
  DRIVERS: 0x00000100,
  JOBS: 0x00000200,
  NOTIFICATIONS: 0x00000400,
  POIS: 0x00000800,
  GEOFENCES: 0x00001000,
  REPORT_TEMPLATES: 0x00002000,
  DRIVER_ASSIGNMENT_UNITS: 0x00004000,
  DRIVER_GROUPS: 0x00008000,
  TRAILERS: 0x00010000,
  TRAILER_GROUPS: 0x00020000,
  TRAILER_ASSIGNMENT_UNITS: 0x00040000,
  ORDERS: 0x00080000,
  GEOFENCE_GROUPS: 0x00100000,
  TAGS: 0x00200000,
  TAG_ASSIGNMENT_UNITS: 0x00400000,
  TAG_GROUPS: 0x00800000,
} as const;

/**
 * @deprecated Prefer WIALON_UNIT_DATA_FLAGS or WIALON_RESOURCE_DATA_FLAGS.
 */
export const WIALON_ITEM_DATA_FLAGS = WIALON_UNIT_DATA_FLAGS;

export type WialonErrorCode =
  (typeof WIALON_ERROR_CODES)[keyof typeof WIALON_ERROR_CODES];

export interface WialonSdkConfig {
  host?: string;
  apiUrl?: string;
  geocodeUrl?: string;
  /** GIS host serving `gis_geocode`. Default `https://geocode-maps.wialon.com`. */
  gisHost?: string;
  fetch?: typeof fetch;
  /** Per-request timeout in ms; a hung upstream aborts instead of pending forever. Default 30 000. */
  timeoutMs?: number;
}

export interface WialonRequestOptions {
  sid?: string | null;
  signal?: AbortSignal;
  dedupe?: boolean;
}

export interface WialonBatchCall<TParams = Record<string, unknown>> {
  svc: string;
  params: TParams;
}

/**
 * The envelope `core/batch` expects. A bare array of calls is rejected — the call list has to sit
 * under `params`, alongside `flags`.
 */
export interface WialonBatchParams<TCall = WialonBatchCall> {
  params: TCall[];
  flags: number;
}

/**
 * A `core/batch` entry Wialon could not execute. It is returned inline, in the failing entry's
 * position, so every batch result is "the success shape or this".
 */
export interface WialonBatchError {
  error: number;
}

export type WialonBatchResponse<T = unknown> = T[];

export interface WialonSearchSpec {
  itemsType: string;
  propName: string;
  propValueMask: string;
  sortType: string;
  or_logic?: boolean;
}

export interface WialonSearchItemsRequest {
  spec: WialonSearchSpec;
  force?: number;
  flags?: number;
  from?: number;
  to?: number;
}

export interface WialonSearchItemsResponse<T = unknown> {
  items: T[];
  totalItemsCount: number;
  searchSpec?: WialonSearchSpec;
  dataFlags?: number;
  indexFrom?: number;
  indexTo?: number;
  error?: number;
}

export interface WialonSearchItemResponse<T = unknown> {
  item?: T;
  error?: number;
}

/** What a call answered with a document rather than JSON hands back. */
export interface WialonFileResponse {
  bytes: ArrayBuffer;
  /** The media type, without its parameters. */
  contentType: string;
  /** From `content-disposition`, when the response carried one. */
  fileName: string | null;
}
