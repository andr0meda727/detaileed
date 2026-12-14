'use client';

import { useChatLive, useUnreadCount } from '@detaileed/chat';

/**
 * The signed-in customer's chat for the header: keeps it live (new messages, read receipts, the badge) and returns
 * how many messages from studios are unread. Does nothing while signed out.
 */
export function useCustomerChat(signedIn: boolean): { unreadCount: number } {
  useChatLive('Customer', { enabled: signedIn });
  const { data } = useUnreadCount('Customer', { enabled: signedIn });
  return { unreadCount: signedIn ? (data ?? 0) : 0 };
}
