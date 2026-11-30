import { WialonService } from "../core/WialonService";
import type {
  WialonLoadIntervalParams,
  WialonLoadLastParams,
  WialonLoadMessagesResponse,
} from "../types/messages";

export class MessagesService extends WialonService {
  /**
   * Loads a unit's messages over a time window (`messages/load_interval`).
   *
   * Payload: the unit, the window, the message-kind flags and how many to load.
   * Returns: the messages and the total the window holds.
   *
   * @example
   * const { messages } = await sdk.messages.loadInterval({
   *   itemId: 12345,
   *   timeFrom,
   *   timeTo,
   *   flags: 1,
   *   flagsMask: 0,
   *   loadCount: 100,
   * });
   */
  loadInterval(
    params: WialonLoadIntervalParams
  ): Promise<WialonLoadMessagesResponse> {
    return this.call<WialonLoadMessagesResponse>(
      "messages/load_interval",
      params
    );
  }

  /**
   * Loads the last messages a unit sent (`messages/load_last`).
   *
   * Payload: the unit, how many messages, and the message-kind flags. `lastTime` defaults to now,
   * which is what makes this "the latest" rather than a window ending somewhere in the past.
   * Returns: the messages, newest last.
   *
   * @example
   * const { messages } = await sdk.messages.loadLast({
   *   itemId: 12345,
   *   lastCount: 10,
   *   flags: 1,
   *   flagsMask: 0,
   * });
   */
  loadLast(
    params: WialonLoadLastParams
  ): Promise<WialonLoadMessagesResponse> {
    const { lastTime, loadCount, ...rest } = params;
    return this.call<WialonLoadMessagesResponse>("messages/load_last", {
      ...rest,
      lastTime: lastTime ?? Math.floor(Date.now() / 1000),
      loadCount: loadCount ?? params.lastCount,
    });
  }

  /**
   * Releases the message buffer the session is holding (`messages/unload`).
   *
   * @example
   * await sdk.messages.unload();
   */
  async unload(): Promise<void> {
    await this.call("messages/unload", {});
  }
}
