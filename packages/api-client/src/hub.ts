import { HubConnectionBuilder, LogLevel, type HubConnection, type IRetryPolicy } from '@microsoft/signalr';
import { apiUrl, getAccessToken } from './fetcher';

/** Where the API maps its chat hub. */
export const CHAT_HUB_PATH = '/hubs/chat';

/**
 * Waits before each reconnect attempt: at once, then 2 s, 10 s, and every 30 s after that, for as long as the page is
 * open (SignalR's default gives up after four tries, which leaves a long-open tab without live updates).
 */
export const hubRetryPolicy: IRetryPolicy = {
  nextRetryDelayInMilliseconds: ({ previousRetryCount }) => [0, 2_000, 10_000][previousRetryCount] ?? 30_000,
};

/**
 * A connection (not started yet) to one of the API's SignalR hubs, on the origin and with the token the app gave
 * `configureApiClient`. The token is read again on every (re)connect, so a refreshed session keeps working.
 *
 * Browsers can't put headers on a WebSocket, so the client sends the token as `?access_token=`, which the API accepts
 * under `/hubs` only. `withCredentials` is off: the API authenticates with tokens, and its CORS policy allows no
 * cookies.
 */
export function createHubConnection(path: string): HubConnection {
  return new HubConnectionBuilder()
    .withUrl(apiUrl(path), {
      accessTokenFactory: async () => (await getAccessToken()) ?? '',
      withCredentials: false,
    })
    .withAutomaticReconnect(hubRetryPolicy)
    .configureLogging(LogLevel.Warning)
    .build();
}
