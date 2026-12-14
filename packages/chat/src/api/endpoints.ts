import {
  getApiConversations,
  getApiConversationsIdMessages,
  getApiConversationsUnreadCount,
  getApiMeConversations,
  getApiMeConversationsIdMessages,
  getApiMeConversationsUnreadCount,
  postApiConversationsIdMessages,
  postApiConversationsIdRead,
  postApiMeConversationsIdMessages,
  postApiMeConversationsIdRead,
} from '@detaileed/api-client';
import type { ChatSide } from '../model/types';

/** The same calls on each side: a customer's under `/api/me/conversations`, the studio's under `/api/conversations`. */
export const CHAT_ENDPOINTS = {
  Customer: {
    path: '/api/me/conversations',
    list: getApiMeConversations,
    unreadCount: getApiMeConversationsUnreadCount,
    messages: getApiMeConversationsIdMessages,
    send: postApiMeConversationsIdMessages,
    markRead: postApiMeConversationsIdRead,
  },
  Studio: {
    path: '/api/conversations',
    list: getApiConversations,
    unreadCount: getApiConversationsUnreadCount,
    messages: getApiConversationsIdMessages,
    send: postApiConversationsIdMessages,
    markRead: postApiConversationsIdRead,
  },
} as const;

/**
 * Query keys of one side's chat, all under the side's path. The dashboard drops every query when the studio changes,
 * so the studio's keys don't need its id.
 */
export const chatKeys = {
  all: (side: ChatSide) => [CHAT_ENDPOINTS[side].path] as const,
  list: (side: ChatSide) => [CHAT_ENDPOINTS[side].path, 'list'] as const,
  unreadCount: (side: ChatSide) => [CHAT_ENDPOINTS[side].path, 'unread-count'] as const,
  /** A conversation just opened, which the list doesn't show until someone writes. */
  conversation: (side: ChatSide, id: string) => [CHAT_ENDPOINTS[side].path, 'conversation', id] as const,
  messages: (side: ChatSide, id: string) => [CHAT_ENDPOINTS[side].path, 'messages', id] as const,
};
