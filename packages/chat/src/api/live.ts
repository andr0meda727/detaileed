import { useEffect } from 'react';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import {
  CHAT_HUB_PATH,
  HubConnectionState,
  createHubConnection,
  hubRetryPolicy,
  type MessageDto,
} from '@detaileed/api-client';
import { toChatMessage, type ChatSide } from '../model/types';
import { addMessageToCache, refreshInbox, updateConversation } from './cache';
import { chatKeys } from './endpoints';

/** The hub's read receipt: `side` has read everything in the conversation sent up to `upTo`. */
interface ConversationRead {
  conversationId: string;
  side: ChatSide;
  upTo: string;
}

export function applyMessageReceived(queryClient: QueryClient, side: ChatSide, dto: MessageDto) {
  addMessageToCache(queryClient, side, toChatMessage(dto));
  void refreshInbox(queryClient, side);
}

export function applyConversationRead(queryClient: QueryClient, side: ChatSide, read: ConversationRead) {
  if (read.side !== side) {
    // The other side's receipt: this side's messages up to then show as seen.
    updateConversation(queryClient, side, read.conversationId, (c) => ({ ...c, otherSideReadUpTo: read.upTo }));
  } else {
    // Read in another tab or by a colleague: the unread counts went down.
    void refreshInbox(queryClient, side);
  }
}

interface ChatLiveOptions {
  /** The studio whose conversations staff watch (the studio side only). */
  studioId?: string;
  /** False while nobody is signed in. */
  enabled?: boolean;
}

/**
 * Keeps one side's chat live while mounted: opens the API's chat hub and turns its events into cache updates, so lists,
 * threads and badges change without a refresh. Mount it once per app, high enough to cover the badge (the dashboard's
 * studio layout, the site's header).
 *
 * After a reconnect it reads everything again (events sent while it was away are lost) and, for staff, watches the
 * studio again (the hub forgets that with the old connection). A failed first start is retried like a reconnect.
 */
export function useChatLive(side: ChatSide, { studioId, enabled = true }: ChatLiveOptions = {}) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!enabled || (side === 'Studio' && !studioId)) return;
    const connection = createHubConnection(CHAT_HUB_PATH);
    let stopped = false;
    let retry: ReturnType<typeof setTimeout> | undefined;

    const watch = async () => {
      if (side === 'Studio') await connection.invoke('WatchStudio', studioId);
    };
    const catchUp = () => queryClient.invalidateQueries({ queryKey: chatKeys.all(side) });

    connection.on('MessageReceived', (dto: MessageDto) => applyMessageReceived(queryClient, side, dto));
    connection.on('ConversationRead', (read: ConversationRead) => applyConversationRead(queryClient, side, read));
    connection.onreconnected(() => {
      watch().catch((err: unknown) => console.warn('[chat] could not watch the studio again', err));
      void catchUp();
    });

    // One pending restart at most: a failed start and a closed connection may both ask for one.
    const restart = (attempt: number) => {
      clearTimeout(retry);
      const delay = hubRetryPolicy.nextRetryDelayInMilliseconds({
        previousRetryCount: attempt,
        elapsedMilliseconds: 0,
        retryReason: new Error('chat hub disconnected'),
      });
      retry = setTimeout(() => void start(attempt + 1), Math.max(delay ?? 30_000, 1_000));
    };

    const start = async (attempt: number) => {
      try {
        await connection.start();
        await watch();
        // Something may have changed between the first reads and the connection.
        if (attempt > 0) void catchUp();
      } catch (err) {
        if (stopped) return;
        console.warn('[chat] live connection failed', err);
        // Started but refused to watch the studio: trying again won't help.
        if (connection.state === HubConnectionState.Disconnected) restart(attempt);
      }
    };
    // Automatic reconnect gives up only when stopped, but the server can also end the connection for good.
    connection.onclose(() => {
      if (!stopped) restart(1);
    });
    // Started on the next tick: an effect that is torn down at once (React's StrictMode in development) then never
    // opens a connection only to stop it mid-negotiation.
    retry = setTimeout(() => void start(0), 0);

    return () => {
      stopped = true;
      clearTimeout(retry);
      void connection.stop();
    };
  }, [side, studioId, enabled, queryClient]);
}
