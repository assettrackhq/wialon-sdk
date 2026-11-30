/** The position carried by a message, when the unit reported one. */
export interface WialonMessagePosition {
  t: number;
  x: number;
  y: number;
  s: number;
  c: number;
  sc?: number;
  z?: number;
}

/**
 * One raw message off the unit's history.
 *
 * `prm`/`prms` are the parameter bag, whose keys are whatever the hardware sends — so they stay
 * open. The index signature keeps the rarer fields (`i`, `f`, `tp`, …) reachable without a cast.
 */
export interface WialonMessage {
  t: number;
  pos?: WialonMessagePosition;
  prm?: Record<string, unknown>;
  prms?: Record<string, unknown>;
  [key: string]: unknown;
}

/**
 * Arguments for `messages/load_interval`.
 *
 * `flags`/`flagsMask` select the message kind: data messages are `flags: 1` with `flagsMask: 0`.
 * A `0xff00` mask matches none of them, which is the usual reason a busy unit comes back empty.
 */
export interface WialonLoadIntervalParams {
  itemId: number;
  timeFrom: number;
  timeTo: number;
  flags: number;
  flagsMask: number;
  loadCount: number;
}

/** Arguments for `messages/load_last`. `lastTime` is the point to count back from. */
export interface WialonLoadLastParams {
  itemId: number;
  lastTime?: number;
  lastCount: number;
  flags: number;
  flagsMask: number;
  loadCount?: number;
}

export interface WialonLoadMessagesResponse {
  count: number;
  messages: WialonMessage[];
}
