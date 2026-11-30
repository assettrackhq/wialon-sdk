/** A timezone entry from the Wialon timezone list. */
export interface WialonTimezoneEntry {
  /** Offset from UTC in seconds (e.g. -28800 for UTC-8). */
  id: number;
  /** Display label (e.g. "(-08:00) Pacific Time (US & Canada)"). */
  name: string;
}

/** A DST rule entry from the Wialon DST list. */
export interface WialonDstEntry {
  /** Bitmask value identifying the DST rule. */
  id: number;
  /** Display label describing the DST rule. */
  name: string;
}

/** Decoded timezone information from a Wialon `tz` custom property value. */
export interface WialonTimezoneInfo {
  /** Timezone offset from UTC in seconds. */
  offsetSeconds: number;
  /** DST rule bitmask ID. */
  dstId: number;
}
