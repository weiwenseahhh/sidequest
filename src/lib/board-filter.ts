/** The Board's client filter, remembered on this device. */
export const BOARD_FILTER_KEY = "sidequest:board-client";
export const ALL_CLIENTS = "all";

export function rememberBoardClient(clientId: string) {
  window.localStorage.setItem(BOARD_FILTER_KEY, clientId);
}
