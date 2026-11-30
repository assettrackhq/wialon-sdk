import type {
  WialonTimezoneEntry,
  WialonDstEntry,
  WialonTimezoneInfo,
} from "../types/timezone";

// ---------------------------------------------------------------------------
//  Constants
// ---------------------------------------------------------------------------

/**
 * Bitmask that isolates the DST-rule bits inside a Wialon `tz` value.
 *
 * The Wialon CMS stores timezone as: `(offset & 0xF000FFFF) | dstRuleId`.
 * So offset occupies bits [31:28] and [15:0], while DST occupies bits [27:16].
 *
 * Offset mask = 0xF000FFFF (decimal 4026597375 — used in Wialon source as
 * the literal that strips DST bits: `N &= 4026597375`).
 */
const TZ_OFFSET_MASK = 0xF000FFFF;
const TZ_DST_MASK = ~TZ_OFFSET_MASK & 0xFFFFFFFF; // 0x0FFF0000

/**
 * Complete list of Wialon-supported timezone offsets.
 * Each `id` is the offset from UTC **in seconds**.
 */
export const WIALON_TIMEZONES: readonly WialonTimezoneEntry[] = [
  { id: -43200, name: "(-12:00) International Date Line West" },
  { id: -39600, name: "(-11:00) Midway Island, Samoa" },
  { id: -36000, name: "(-10:00) Hawaii" },
  { id: -34200, name: "(-09:30) French Polynesia, Marquesas Islands" },
  { id: -32400, name: "(-09:00) Alaska" },
  { id: -28800, name: "(-08:00) Pacific Time (US & Canada)" },
  { id: -25200, name: "(-07:00) Mountain Time (US & Canada)" },
  { id: -21600, name: "(-06:00) Central Time (US & Canada), Guadalajara, Mexico city" },
  { id: -18000, name: "(-05:00) Eastern time (US & Canada)" },
  { id: -16200, name: "(-04:30) Venezuela" },
  { id: -14400, name: "(-04:00) Atlantic time (Canada), Manaus, Santiago" },
  { id: -12600, name: "(-03:30) Newfoundland" },
  { id: -10800, name: "(-03:00) Greenland, Brasilia, Montevideo" },
  { id: -7200, name: "(-02:00) Mid-Atlantic" },
  { id: -3600, name: "(-01:00) Azores" },
  { id: 0, name: "(00:00) GMT: Dublin, Edinburgh, Lisbon, London" },
  { id: 3600, name: "(+01:00) Amsterdam, Berlin, Rome, Vienna, Prague, Brussels" },
  { id: 7200, name: "(+02:00) Athens, Istanbul, Beirut, Cairo, Jerusalem, Kaliningrad" },
  { id: 10800, name: "(+03:00) Minsk, Baghdad, Moscow, St. Petersburg, Volgograd" },
  { id: 12600, name: "(+03:30) Iran" },
  { id: 14400, name: "(+04:00) Baku, Yerevan, Izhevsk, Samara" },
  { id: 16200, name: "(+04:30) Afghanistan" },
  { id: 18000, name: "(+05:00) Tashkent, Ekaterinburg" },
  { id: 19800, name: "(+05:30) Chennai, Kolkata, Mumbai, New Delhi" },
  { id: 20700, name: "(+05:45) Nepal" },
  { id: 21600, name: "(+06:00) Astana, Dhaka, Omsk" },
  { id: 23400, name: "(+06:30) Myanmar, Cocos Islands" },
  { id: 25200, name: "(+07:00) Bangkok, Hanoj, Jakarta, Krasnoyarsk, Kemerovo, Novosibirsk" },
  { id: 28800, name: "(+08:00) Ulaanbaatar, Perth, Irkutsk, Chita" },
  { id: 32400, name: "(+09:00) Japan Standard Time, Yakutsk" },
  { id: 34200, name: "(+09:30) Australian Central Standard Time" },
  { id: 36000, name: "(+10:00) Canberra, Melbourne, Sydney, Hobart, Vladivostok, Magadan" },
  { id: 37800, name: "(+10:30) Lord Howe Standard Time" },
  { id: 39600, name: "(+11:00) Solomon Is., New Caledonia, Chokurdakh, Sakhalin" },
  { id: 43200, name: "(+12:00) Auckland, Wellington, Anadyr, Petropavlovsk-Kamchatsky" },
  { id: 45900, name: "(+12:45) New Zealand, Chatham Island" },
  { id: 46800, name: "(+13:00) Nuku'alofa" },
  { id: 50400, name: "(+14:00) Kiribati, Line Islands" },
];

/**
 * Complete list of Wialon-supported DST rules.
 * Each `id` is the bitmask value stored inside the `tz` custom property.
 */
export const WIALON_DST_RULES: readonly WialonDstEntry[] = [
  { id: 134217728, name: "None" },
  { id: 168099840, name: "Russia: time zones before October 26, 2014" },
  { id: 184745984, name: "Europe: from the last Sunday of March to the last Sunday of October" },
  { id: 168624128, name: "Israel: from the Friday before the last Sunday of March to the last Sunday of October" },
  { id: 167837696, name: "United States, Canada: from the second Sunday of March to the first Sunday of November" },
  { id: 168034304, name: "Jordan: from the last Friday of March to the last Friday of October" },
  { id: 168165376, name: "Syria: time zones before October 4, 2022" },
  { id: 168230912, name: "Mexico (PSST), Turks & Caicos Islands: from the first Sunday of April to the last Sunday of October" },
  { id: 168296448, name: "Cuba: from the second Sunday of March to the first Sunday of November" },
  { id: 168558592, name: "Iran: from March 22nd to September 22nd (from March 21st to September 21st in a leap year)" },
  { id: 169934848, name: "Namibia: from the first Sunday of September to the first Sunday of April" },
  { id: 170000384, name: "New Zealand: from the last Sunday of September to the first Sunday of April" },
  { id: 170065920, name: "Chile: from second Sunday in September to first Sunday in April" },
  { id: 170131456, name: "Brazil: from the third Sunday of October to the third Sunday of February" },
  { id: 170196992, name: "Paraguay: from the first Sunday of October to the last Sunday of March" },
  { id: 170328064, name: "Australia: from the first Sunday of October to the first Sunday of April" },
  { id: 170393600, name: "Tasmania: from the first Sunday of October to the first Sunday of April" },
  { id: 170459136, name: "Fiji: from the first Sunday of November to the third Sunday of January" },
];

// ---------------------------------------------------------------------------
//  Decoding
// ---------------------------------------------------------------------------

/**
 * Decodes a Wialon `tz` custom-property value into its offset and DST
 * components.
 *
 * The combined value is built as: `(offset & 0xF000FFFF) | dstRuleId`.
 * Offset occupies the non-contiguous bits [31:28] + [15:0].
 * DST occupies bits [27:16] (mask 0x0FFF0000).
 */
export function decodeWialonTimezone(tzValue: number): WialonTimezoneInfo {
  const dstId = (tzValue & TZ_DST_MASK) >>> 0;

  // Extract offset by masking with 0xF000FFFF.  For negative offsets
  // (bit 31 set), the DST-region bits [27:16] were originally all 1s
  // (from the two's-complement representation) but got stripped during
  // storage.  Restore them so we recover the correct signed int32.
  let offsetSeconds = tzValue & TZ_OFFSET_MASK;
  if (offsetSeconds < 0) {
    offsetSeconds |= TZ_DST_MASK;
  }

  return { offsetSeconds, dstId };
}

/**
 * Returns the browser's current timezone offset from UTC in seconds.
 * Matches Wialon's own fallback when no user `tz` property is set.
 */
export function getDefaultTimezoneOffsetSeconds(): number {
  return -new Date().getTimezoneOffset() * 60;
}

// ---------------------------------------------------------------------------
//  Formatting
// ---------------------------------------------------------------------------

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/**
 * Formats a Unix timestamp (seconds) in the given timezone offset.
 *
 * Supported format tokens: `YYYY`, `MM`, `DD`, `HH`, `mm`, `ss`.
 * Default format: `"YYYY-MM-DD HH:mm:ss"`.
 */
export function formatWialonDateTime(
  unixSeconds: number,
  tzOffsetSeconds: number,
  format: string = "YYYY-MM-DD HH:mm:ss",
): string {
  const adjustedMs = (unixSeconds + tzOffsetSeconds) * 1000;
  const d = new Date(adjustedMs);

  const year = d.getUTCFullYear();
  const month = d.getUTCMonth() + 1;
  const day = d.getUTCDate();
  const hours = d.getUTCHours();
  const minutes = d.getUTCMinutes();
  const seconds = d.getUTCSeconds();

  const values: Record<string, string> = {
    YYYY: String(year),
    MM: pad2(month),
    DD: pad2(day),
    HH: pad2(hours),
    mm: pad2(minutes),
    ss: pad2(seconds),
  };

  // One pass over every token. Chained `String.replace(token, …)` calls only ever replaced the
  // first occurrence, so a format naming a token twice printed the literal the second time.
  return format.replace(/YYYY|MM|DD|HH|mm|ss/g, (token) => values[token] ?? token);
}

/**
 * Formats a timezone offset (in seconds) as a human-readable string.
 *
 * @example
 * formatTimezoneOffset(3600)   // "UTC+01:00"
 * formatTimezoneOffset(-18000) // "UTC-05:00"
 * formatTimezoneOffset(19800)  // "UTC+05:30"
 */
export function formatTimezoneOffset(offsetSeconds: number): string {
  const sign = offsetSeconds >= 0 ? "+" : "-";
  const abs = Math.abs(offsetSeconds);
  const h = Math.floor(abs / 3600);
  const m = Math.floor((abs % 3600) / 60);
  return `UTC${sign}${pad2(h)}:${pad2(m)}`;
}

// Both lookups run per row in a table that can hold hundreds, so the tables are indexed once
// instead of scanned on every call.
const TIMEZONE_LABELS = new Map(WIALON_TIMEZONES.map((tz) => [tz.id, tz.name]));
const DST_LABELS = new Map(WIALON_DST_RULES.map((rule) => [rule.id, rule.name]));

/**
 * Looks up the display label for a timezone offset.
 * Returns `undefined` if the offset is not in the standard Wialon list.
 */
export function getTimezoneLabel(offsetSeconds: number): string | undefined {
  return TIMEZONE_LABELS.get(offsetSeconds);
}

/**
 * Looks up the display label for a DST rule id.
 * Returns `undefined` if the id is not in the standard Wialon list.
 */
export function getDstLabel(dstId: number): string | undefined {
  return DST_LABELS.get(dstId);
}

// ---------------------------------------------------------------------------
//  DST resolution
// ---------------------------------------------------------------------------

/** When a DST period starts/ends: on the `dow` of `month`, the `week`-th occurrence (or `-1` = last, `day = fixed day`). */
interface DstAnchor {
  /** 0-indexed month. */
  month: number;
  /** 1–5 = k-th occurrence of `dow`, -1 = last. Ignored when `day` is set. */
  week: number;
  /** Day of week (0 = Sunday). Ignored when `day` is set. */
  dow: number;
  /** Fixed day of month (takes precedence over `week`/`dow`). */
  day?: number;
  /** Shift the resolved day by whole days (e.g. Israel's Friday-before-last-Sunday start). */
  dayShift?: number;
  /** The local clock hour (in the *base* offset) the period switches, or the UTC hour when `utc` is set. */
  hour: number;
  /** Anchor the switch to a UTC instant instead of local clock time (EU switches together at 01:00 UTC). */
  utc?: boolean;
}

interface DstRuleSpec {
  on: DstAnchor;
  off: DstAnchor;
}

/**
 * One row per Wialon DST rule id, describing when that region's summer time starts and ends.
 * Transitions are anchored to the local base clock (or a shared UTC hour for the EU) — a switch
 * computed on a zone's own wall clock, which is how each region actually observes it.
 */
const DST_RULES = new Map<number, DstRuleSpec>([
  // Europe: last Sunday of March → last Sunday of October, together at 01:00 UTC.
  [184745984, { on: { month: 2, week: -1, dow: 0, hour: 1, utc: true }, off: { month: 9, week: -1, dow: 0, hour: 1, utc: true } }],
  // US/Canada: second Sunday of March → first Sunday of November, 02:00 local.
  [167837696, { on: { month: 2, week: 2, dow: 0, hour: 2 }, off: { month: 10, week: 1, dow: 0, hour: 2 } }],
  // Cuba follows the US pattern.
  [168296448, { on: { month: 2, week: 2, dow: 0, hour: 2 }, off: { month: 10, week: 1, dow: 0, hour: 2 } }],
  // Russia (time zones before October 26, 2014): last Sunday of March → last Sunday of October.
  [168099840, { on: { month: 2, week: -1, dow: 0, hour: 2 }, off: { month: 9, week: -1, dow: 0, hour: 2 } }],
  // Israel: the Friday before the last Sunday of March → last Sunday of October.
  [168624128, { on: { month: 2, week: -1, dow: 0, hour: 2, dayShift: -2 }, off: { month: 9, week: -1, dow: 0, hour: 2 } }],
  // Jordan: last Friday of March → last Friday of October (DST ended 2022-10, rule kept for history).
  [168034304, { on: { month: 2, week: -1, dow: 5, hour: 2 }, off: { month: 9, week: -1, dow: 5, hour: 2 } }],
  // Syria (rule kept for before October 2022): last Friday of March → last Friday of October.
  [168165376, { on: { month: 2, week: -1, dow: 5, hour: 2 }, off: { month: 9, week: -1, dow: 5, hour: 2 } }],
  // Mexico (PSST), Turks & Caicos: first Sunday of April → last Sunday of October.
  [168230912, { on: { month: 3, week: 1, dow: 0, hour: 2 }, off: { month: 9, week: -1, dow: 0, hour: 2 } }],
  // Iran: March 22 → September 22, fixed dates (rule kept for before DST's 2022 abolition).
  [168558592, { on: { month: 2, week: 0, dow: 0, hour: 0, day: 22 }, off: { month: 8, week: 0, dow: 0, hour: 0, day: 22 } }],
  // Southern hemisphere — the DST period wraps around New Year:
  // Namibia: first Sunday of September → first Sunday of April.
  [169934848, { on: { month: 8, week: 1, dow: 0, hour: 2 }, off: { month: 3, week: 1, dow: 0, hour: 2 } }],
  // New Zealand: last Sunday of September → first Sunday of April, 02:00.
  [170000384, { on: { month: 8, week: -1, dow: 0, hour: 2 }, off: { month: 3, week: 1, dow: 0, hour: 2 } }],
  // Chile: second Sunday of September → second Sunday of April.
  [170065920, { on: { month: 8, week: 2, dow: 0, hour: 2 }, off: { month: 3, week: 2, dow: 0, hour: 2 } }],
  // Brazil: third Sunday of October → third Sunday of February (rule kept for history).
  [170131456, { on: { month: 9, week: 3, dow: 0, hour: 2 }, off: { month: 1, week: 3, dow: 0, hour: 2 } }],
  // Paraguay: first Sunday of October → last Sunday of March.
  [170196992, { on: { month: 9, week: 1, dow: 0, hour: 2 }, off: { month: 2, week: -1, dow: 0, hour: 2 } }],
  // Mainland Australia: first Sunday of October → first Sunday of April.
  [170328064, { on: { month: 9, week: 1, dow: 0, hour: 2 }, off: { month: 3, week: 1, dow: 0, hour: 2 } }],
  // Tasmania: same as mainland Australia.
  [170393600, { on: { month: 9, week: 1, dow: 0, hour: 2 }, off: { month: 3, week: 1, dow: 0, hour: 2 } }],
  // Fiji: first Sunday of November → third Sunday of January.
  [170459136, { on: { month: 10, week: 1, dow: 0, hour: 2 }, off: { month: 0, week: 3, dow: 0, hour: 2 } }],
]);

/** Day of month of the `week`-th (or last) occurrence of `dow` in `month` of `year`. */
function anchorDay(anchor: DstAnchor, year: number): number {
  if (anchor.day != null) return anchor.day;

  const first = Date.UTC(year, anchor.month, 1);
  const firstDow = new Date(first).getUTCDay();
  const dayOfMonth = anchor.week > 0
    ? 1 + (anchor.week - 1) * 7 + (anchor.dow - firstDow + 7) % 7
    : // Last occurrence: start from the month's end and walk back to `dow`.
      new Date(Date.UTC(year, anchor.month + 1, 0)).getUTCDate() -
      (new Date(Date.UTC(year, anchor.month + 1, 0)).getUTCDay() - anchor.dow + 7) % 7;

  if (anchor.dayShift) return dayOfMonth + anchor.dayShift;
  return dayOfMonth;
}

/** Instant (UTC seconds) at which the anchor switch happens in `year`, given the zone's base offset. */
function anchorInstant(anchor: DstAnchor, year: number, baseOffsetSeconds: number): number {
  // Date.UTC speaks milliseconds; every caller compares in seconds.
  const instant = Date.UTC(year, anchor.month, anchorDay(anchor, year), anchor.hour) / 1000;
  // A local-clock anchor is a wall-clock time, so it lands at a different UTC instant per zone.
  return anchor.utc ? instant : instant - baseOffsetSeconds;
}

/** Whether the DST period of `spec` covers `atUnixSeconds`, judged on the zone's own base-offset clock. */
function isDstActive(spec: DstRuleSpec, atUnixSeconds: number, baseOffsetSeconds: number): boolean {
  // A rule whose start month is later than its end month wraps around New Year (southern hemisphere).
  const wrapsYear = spec.on.month >= spec.off.month;
  // Pick years by the wall calendar of the zone itself, so southern rules resolve in their own December.
  const localYear = new Date((atUnixSeconds + baseOffsetSeconds) * 1000).getUTCFullYear();
  for (const year of [localYear, localYear + 1, localYear - 1]) {
    const start = anchorInstant(spec.on, year, baseOffsetSeconds);
    const end = anchorInstant(spec.off, year + (wrapsYear ? 1 : 0), baseOffsetSeconds);
    if (start <= atUnixSeconds && atUnixSeconds < end) return true;
  }
  return false;
}

const DST_NONE_RULE_ID = 134217728;
/** The hour a summer period adds on top of the base offset. */
const DST_SHIFT_SECONDS = 3600;

/**
 * The UTC offset (seconds, east positive) to apply to a Wialon user's `tz` property at an instant.
 *
 * Wialon encodes the user's timezone into `prp.tz` as `(base offset & 0xF000FFFF) | dstRuleId` —
 * a base offset plus a DST rule, not an instant-ready offset. This resolves which offset is in
 * force *at `atUnixSeconds`*: decode the parts, test the rule, and return base + 1 h when summer
 * time is running. A missing or unparseable value falls back to the viewer's browser offset —
 * the same fallback Wialon's own UI applies when no `tz` property is set.
 *
 * @example
 * wialonTimezoneOffsetSeconds(prp.tz);                        // the user's offset right now
 * wialonTimezoneOffsetSeconds(prp.tz, eventDateSeconds);      // the offset on that date
 */
export function wialonTimezoneOffsetSeconds(
  tzValue: number | string | null | undefined,
  atUnixSeconds: number = Date.now() / 1000
): number {
  if (tzValue == null || tzValue === "") return getDefaultTimezoneOffsetSeconds();

  const parsed = typeof tzValue === "number" ? tzValue : Number(String(tzValue).trim());
  // A malformed property cannot be trusted as an offset either.
  if (!Number.isFinite(parsed)) return getDefaultTimezoneOffsetSeconds();

  const { offsetSeconds, dstId } = decodeWialonTimezone(parsed);
  const rule = DST_RULES.get(dstId);
  if (!rule || dstId === DST_NONE_RULE_ID) return offsetSeconds;

  return isDstActive(rule, atUnixSeconds, offsetSeconds)
    ? offsetSeconds + DST_SHIFT_SECONDS
    : offsetSeconds;
}
