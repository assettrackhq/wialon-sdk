import { describe, expect, it } from "vitest";
import {
  WIALON_DST_RULES,
  WIALON_TIMEZONES,
  decodeWialonTimezone,
  formatTimezoneOffset,
  formatWialonDateTime,
  getDstLabel,
  getTimezoneLabel,
  wialonTimezoneOffsetSeconds,
} from "../src";

/** Wialon stores the `tz` property as `(offset & 0xF000FFFF) | dstRuleId`. */
function encodeWialonTimezone(offsetSeconds: number, dstId: number): number {
  return ((offsetSeconds & 0xf000ffff) | dstId) >>> 0;
}

const DST_NONE = 134217728;
const DST_EUROPE = 184745984;

describe("decodeWialonTimezone()", () => {
  it("decodes a positive offset", () => {
    const encoded = encodeWialonTimezone(3600, DST_EUROPE);

    expect(decodeWialonTimezone(encoded)).toEqual({
      offsetSeconds: 3600,
      dstId: DST_EUROPE,
    });
  });

  it("restores the sign of a negative offset the encoding stripped", () => {
    const encoded = encodeWialonTimezone(-18000, DST_NONE);

    expect(decodeWialonTimezone(encoded)).toEqual({
      offsetSeconds: -18000,
      dstId: DST_NONE,
    });
  });

  it("round-trips every standard timezone against every standard DST rule", () => {
    for (const tz of WIALON_TIMEZONES) {
      for (const dst of WIALON_DST_RULES) {
        expect(decodeWialonTimezone(encodeWialonTimezone(tz.id, dst.id))).toEqual({
          offsetSeconds: tz.id,
          dstId: dst.id,
        });
      }
    }
  });

  it("decodes a zero offset without inventing DST bits", () => {
    expect(decodeWialonTimezone(encodeWialonTimezone(0, DST_NONE))).toEqual({
      offsetSeconds: 0,
      dstId: DST_NONE,
    });
  });
});

describe("formatWialonDateTime()", () => {
  it("shifts a Unix timestamp into the given offset", () => {
    // 2023-11-14T22:13:20Z
    expect(formatWialonDateTime(1700000000, 3600)).toBe("2023-11-14 23:13:20");
  });

  it("shifts backwards for a negative offset, crossing the day boundary", () => {
    expect(formatWialonDateTime(1700000000, -86400)).toBe("2023-11-13 22:13:20");
  });

  it("honours a custom format string", () => {
    expect(formatWialonDateTime(1700000000, 0, "DD/MM/YYYY HH:mm")).toBe("14/11/2023 22:13");
  });
});

describe("formatTimezoneOffset()", () => {
  it("formats whole, half and negative hour offsets", () => {
    expect(formatTimezoneOffset(0)).toBe("UTC+00:00");
    expect(formatTimezoneOffset(3600)).toBe("UTC+01:00");
    expect(formatTimezoneOffset(19800)).toBe("UTC+05:30");
    expect(formatTimezoneOffset(-18000)).toBe("UTC-05:00");
    expect(formatTimezoneOffset(-12600)).toBe("UTC-03:30");
  });
});

describe("label lookups", () => {
  it("resolves known timezone and DST ids", () => {
    expect(getTimezoneLabel(0)).toContain("GMT");
    expect(getDstLabel(DST_NONE)).toBe("None");
  });

  it("returns undefined for ids outside the Wialon lists", () => {
    expect(getTimezoneLabel(12_345)).toBeUndefined();
    expect(getDstLabel(1)).toBeUndefined();
  });
});

describe("formatWialonDateTime() token handling", () => {
  it("replaces every occurrence of a token, not only the first", () => {
    // Chained String.replace(token, …) stopped at the first hit and printed the literal after it.
    expect(formatWialonDateTime(0, 0, "YYYY-MM-DD (YYYY)")).toBe("1970-01-01 (1970)");
    expect(formatWialonDateTime(0, 0, "HH:mm HH:mm")).toBe("00:00 00:00");
  });

  it("leaves text that is not a token alone", () => {
    expect(formatWialonDateTime(0, 0, "week YYYY")).toBe("week 1970");
  });
});

describe("wialonTimezoneOffsetSeconds()", () => {
  const EU = 184745984;
  const US = 167837696;
  const NZ = 170000384;

  // Encoded as `(offset & 0xF000FFFF) | dstRuleId`, exactly as Wialon stores `prp.tz`.
  const encode = (offsetSeconds: number, dstId: number): number =>
    ((offsetSeconds & 0xf000ffff) | dstId) >>> 0;

  // Mid-period dates: 2026-07-01 12:00 UTC (EU/US summer, NZ winter) and 2026-01-15 (the reverse).
  const JULY = Date.UTC(2026, 6, 1, 12) / 1000;
  const JANUARY = Date.UTC(2026, 0, 15, 12) / 1000;

  it("adds an hour inside the EU summer period and returns the base outside it", () => {
    const tz = encode(3600, EU);
    expect(wialonTimezoneOffsetSeconds(tz, JULY)).toBe(7200);
    expect(wialonTimezoneOffsetSeconds(tz, JANUARY)).toBe(3600);
  });

  it("resolves the offset that a displayed moment actually carries", () => {
    // The DST switch instant is the reason the offset must be resolved per date, not per session.
    // EU switches on 2026-03-29 at 01:00 UTC; a moment one second before still carries +01:00.
    const tz = encode(3600, EU);
    const before = Date.UTC(2026, 2, 29, 0, 59, 59) / 1000;
    const after = Date.UTC(2026, 2, 29, 1, 0) / 1000;
    expect(wialonTimezoneOffsetSeconds(tz, before)).toBe(3600);
    expect(wialonTimezoneOffsetSeconds(tz, after)).toBe(7200);
  });

  it("follows the US rule: second Sunday of March through first Sunday of November", () => {
    const tz = encode(-28800, US);
    expect(wialonTimezoneOffsetSeconds(tz, JULY)).toBe(-25200);
    expect(wialonTimezoneOffsetSeconds(tz, JANUARY)).toBe(-28800);
  });

  it("wraps the southern-hemisphere period across the year boundary", () => {
    // New Zealand: summer spans December — active in January, off in July.
    const tz = encode(43200, NZ);
    expect(wialonTimezoneOffsetSeconds(tz, JANUARY)).toBe(46800);
    expect(wialonTimezoneOffsetSeconds(tz, JULY)).toBe(43200);
  });

  it("treats a value with the 'no DST' rule as its base offset at any date", () => {
    const tz = encode(39600, 134217728);
    expect(wialonTimezoneOffsetSeconds(tz, JULY)).toBe(39600);
  });

  it("accepts the string form Wialon stores the property in", () => {
    expect(wialonTimezoneOffsetSeconds(String(encode(3600, EU)), JULY)).toBe(7200);
  });

  it("falls back to the browser offset for a missing or unreadable property", () => {
    const browserOffset = -new Date().getTimezoneOffset() * 60;
    expect(wialonTimezoneOffsetSeconds(undefined, JULY)).toBe(browserOffset);
    expect(wialonTimezoneOffsetSeconds(null)).toBe(browserOffset);
    expect(wialonTimezoneOffsetSeconds("not a number")).toBe(browserOffset);
  });

  it("returns the base offset for a bare encoded value with no DST bits at any date", () => {
    // Some accounts store the plain zone offset; decoding it yields no rule to apply.
    expect(wialonTimezoneOffsetSeconds(3600, JULY)).toBe(3600);
  });
});
