# @detaileed/chat

The chat between customers and studios, shared by both apps: the customer site uses the customer side
(`/api/me/conversations`), the dashboard the studio side (`/api/conversations`).

- `model/`: conversations and messages as the apps use them, and pure helpers (order, day headings, read receipts).
- `api/`: React Query hooks for either side (conversations, unread count, messages, send, mark read, open) and
  `useChatLive`, which keeps the caches current from the API's chat hub (`/hubs/chat`).
