// ABOUTME: Builder and error guard for Wialon's core/batch envelope.
// ABOUTME: Single source of the payload shape so every service packs a batch the same way.

import type { WialonBatchError, WialonBatchParams } from "../types/common";

/**
 * Wraps a call list in the envelope `core/batch` accepts: `{ params: [...calls], flags }`.
 * Sending the bare array is rejected, so every batching service goes through this.
 */
export function buildBatchParams<TCall extends { svc: string; params: unknown }>(
  calls: TCall[],
  flags = 0
): WialonBatchParams<TCall> {
  return { params: calls, flags };
}

/**
 * Narrows a single `core/batch` result to the failure shape. Individual entries fail routinely —
 * error 1003 ("no data for the selected interval") is a normal answer for a unit with no data —
 * so a consumer has to check every entry before reading the success fields.
 */
export function isBatchError(result: unknown): result is WialonBatchError {
  if (result === null || typeof result !== "object" || !("error" in result)) return false;
  const code = result.error;
  // `error: 0` is Wialon saying "no error" — the transport reads it that way too, and some
  // success shapes (a search response, for one) carry the field set to zero.
  return typeof code === "number" && code !== 0;
}
