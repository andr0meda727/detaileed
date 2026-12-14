import type { ChatSide, ConversationDto, MessageDto } from '@detaileed/api-client';

export type { ChatSide };

/** The API's limit: a message is at most this long after trimming. */
export const MAX_MESSAGE_LENGTH = 2000;

/** A conversation as one side sees it, with numbers as numbers (the API may send them as strings). */
export interface Conversation {
  id: string;
  studioId: string;
  studioName: string;
  customerName: string;
  /** UTC moment of the newest message; null while nobody has written. */
  lastMessageAt: string | null;
  lastMessagePreview: string | null;
  /** The other side's messages this side hasn't read. */
  unreadCount: number;
  /** The read receipt: the other side has read everything sent up to this moment. */
  otherSideReadUpTo: string | null;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  /** Who wrote it. */
  side: ChatSide;
  body: string;
  /** UTC moment, also the order of the conversation. */
  sentAt: string;
  /** The id the sender's app gave it, so the app can match the message it showed while sending. */
  clientMessageId: string;
}

/** One page of messages, newest first; `nextCursor` asks for older ones (null at the start of the conversation). */
export interface MessagePage {
  items: ChatMessage[];
  nextCursor: string | null;
}

/** A message this app is sending, or failed to send; shown below the saved ones until the API has it. */
export interface OutgoingMessage {
  clientMessageId: string;
  body: string;
  status: 'sending' | 'failed';
  /** Why it failed, for the person. */
  error?: string;
}

/**
 * A new id for an outgoing message. `crypto.randomUUID` exists only on secure pages (https, localhost), so a page opened
 * over plain http (a phone on the local network) builds a version 4 UUID from `getRandomValues`, which works anywhere.
 */
export function newClientMessageId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function toConversation(dto: ConversationDto): Conversation {
  return {
    id: dto.id,
    studioId: dto.studioId,
    studioName: dto.studioName,
    customerName: dto.customerName,
    lastMessageAt: dto.lastMessageAt,
    lastMessagePreview: dto.lastMessagePreview,
    unreadCount: Number(dto.unreadCount),
    otherSideReadUpTo: dto.otherSideReadUpTo,
  };
}

export function toChatMessage(dto: MessageDto): ChatMessage {
  return {
    id: dto.id,
    conversationId: dto.conversationId,
    side: dto.side,
    body: dto.body,
    sentAt: dto.sentAt,
    clientMessageId: dto.clientMessageId,
  };
}

/** The name of whom this side talks to: a customer sees the studio, the studio sees the customer. */
export const otherPartyName = (conversation: Pick<Conversation, 'studioName' | 'customerName'>, side: ChatSide) =>
  side === 'Customer' ? conversation.studioName : conversation.customerName;
