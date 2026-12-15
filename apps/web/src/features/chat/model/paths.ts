/** The customer's messages, with a conversation open. */
export const messagesPath = (conversationId?: string | null) =>
  conversationId ? `/account/messages?conversation=${encodeURIComponent(conversationId)}` : '/account/messages';

/** The messages page that starts (or finds) the conversation with a studio and opens it. */
export const writeToStudioPath = (studioId: string) => `/account/messages?studio=${encodeURIComponent(studioId)}`;
