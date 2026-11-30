import type { WialonBatchResponse } from "./common";

export interface WialonCustomPropertiesResponse {
  prp?: Record<string, string>;
}

export interface WialonUpdateCustomPropertyPayload {
  itemId: number;
  name: string;
  value: string;
}

export type WialonUpdateCustomPropertiesResponse = WialonBatchResponse<unknown>;
