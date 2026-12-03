import { problem } from '../http.ts';
import { route, type MockRequest, type Route } from '../router.ts';
import { requireStudio, requireUser } from '../store/context.ts';
import { paged } from '../store/paging.ts';

const noConversation = () => {
  throw problem(404, 'CONVERSATION_NOT_FOUND', 'Nie znaleziono rozmowy.');
};

/** One side's chat routes: `caller` checks who asks, `refuseOpening` says why no conversation starts. */
const conversationRoutes = (prefix: string, caller: (req: MockRequest) => unknown, refuseOpening: () => never) => [
  route('POST', prefix, (req) => {
    caller(req);
    return refuseOpening();
  }),
  route('GET', prefix, (req) => {
    caller(req);
    return paged([], req.query);
  }),
  route('GET', `${prefix}/unread-count`, (req) => {
    caller(req);
    return { count: 0 };
  }),
  route('GET', `${prefix}/{id}/messages`, (req) => {
    caller(req);
    return noConversation();
  }),
  route('POST', `${prefix}/{id}/messages`, (req) => {
    caller(req);
    return noConversation();
  }),
  route('POST', `${prefix}/{id}/read`, (req) => {
    caller(req);
    return noConversation();
  }),
];

/**
 * The chat between customers and studios isn't in the apps yet, so the mock has no conversations: lists are empty,
 * nothing is unread, and a conversation can't be opened or found.
 */
export const chatRoutes: Route[] = [
  ...conversationRoutes('/api/conversations', requireStudio, () => {
    throw problem(
      404,
      'CHAT_NO_CONTACT',
      'Rozmowę można rozpocząć tylko z klientem, który wysłał prośbę o rezerwację.',
    );
  }),
  ...conversationRoutes('/api/me/conversations', requireUser, () => {
    throw problem(404, 'CHAT_STUDIO_NOT_AVAILABLE', 'Z tym studiem nie można teraz rozpocząć rozmowy.');
  }),
];
