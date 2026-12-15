import { afterEach, describe, expect, it } from 'vitest';
import { CHAT_HUB_PATH, HubConnectionState, configureApiClient, createHubConnection, hubRetryPolicy } from '../src';
import { getAccessToken } from '../src/fetcher';

afterEach(() => configureApiClient({ baseUrl: '' }));

const delay = (previousRetryCount: number) =>
  hubRetryPolicy.nextRetryDelayInMilliseconds({ previousRetryCount, elapsedMilliseconds: 0, retryReason: new Error() });

describe('createHubConnection', () => {
  it('connects to the hub on the configured api origin, not started yet', () => {
    configureApiClient({ baseUrl: 'https://api.test/' });
    const connection = createHubConnection(CHAT_HUB_PATH);
    expect(connection.baseUrl).toBe('https://api.test/hubs/chat');
    expect(connection.state).toBe(HubConnectionState.Disconnected);
  });

  it('reads the token the app registered, null when anonymous', async () => {
    configureApiClient({ baseUrl: '', getToken: async () => 'tok' });
    expect(await getAccessToken()).toBe('tok');
    configureApiClient({ baseUrl: '' });
    expect(await getAccessToken()).toBeNull();
  });

  it('keeps reconnecting, slowing down to every 30 seconds', () => {
    expect([0, 1, 2, 3, 50].map(delay)).toEqual([0, 2_000, 10_000, 30_000, 30_000]);
  });
});
