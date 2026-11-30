export interface WialonPosition {
  x: number;
  y: number;
  z?: number;
  t: number;
  s?: number;
  c?: number;
  sc?: number;
}

export interface WialonProfileField {
  id: number;
  n: string;
  v: string;
}

export interface WialonSensor {
  id: number;
  n: string;
  t: string;
  d: string;
  m: string;
  p: string;
  f: number;
  c: string;
}

export interface WialonUnit {
  id: number;
  nm: string;
  cls?: number;
  uri?: string;
  pflds?: WialonProfileField[] | Record<string, WialonProfileField>;
  flds?: WialonProfileField[] | Record<string, WialonProfileField>;
  pos?: WialonPosition;
  sens?: Record<string, WialonSensor>;
  lmsg?: {
    t: number;
    f: number;
    tp: number;
    pos?: WialonPosition;
    p?: Record<string, number | string>;
  };
  /** Measurement system: 0 SI, 1 US, 2 imperial, 3 metric with gallons (BASE flag `mu`). */
  mu?: number;
  /** Odometer counter — km, or miles when `mu` is US/imperial (COUNTERS data flag). */
  cnm?: number;
  /** Odometer counter, always km when Wialon returns it (COUNTERS data flag). Prefer over `cnm`. */
  cnm_km?: number;
  /** Engine-hours counter, hours (COUNTERS data flag) — Wialon reports it already scaled. */
  cneh?: number;
  /** Service intervals keyed by sequence index (MAINTENANCE data flag). */
  si?: Record<string, { id: number; n: string; t: string; im: number; it: number; ie: number; pm: number; pt: number; pe: number; c?: number }>;
  /** Maximum number of service intervals the unit allows. */
  simax?: number;
  /** Custom properties keyed by name (CUSTOM_PROPERTIES data flag) — carries the service log. */
  prp?: Record<string, string>;
  [key: string]: unknown;
}

export interface WialonCalcLastValue<T = number | string> {
  value: T;
  format?: {
    value: string;
  };
}

export interface WialonCalcLastPosition {
  y: number;
  x: number;
  c: number;
  sc?: number;
  z?: WialonCalcLastValue<number>;
  s?: WialonCalcLastValue<number>;
}

export interface WialonCalcLastUnitResult {
  i: number;
  mileage?: WialonCalcLastValue<number>;
  engine_hours?: WialonCalcLastValue<number>;
  pos?: WialonCalcLastPosition;
  sensors?: Record<string, WialonCalcLastValue<number | string>>;
  error?: number;
}
