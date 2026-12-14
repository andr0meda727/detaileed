import type { ChatSide } from '@detaileed/api-client';
import { stableId } from '../store/ids.ts';
import { at, plusMinutes } from '../store/time.ts';
import type { ChatConversation, ChatMessage } from '../store/types.ts';
import { USER } from './accounts.ts';
import { partnerId } from './marketplace.ts';
import { STUDIO } from './studios.ts';

/** When a sample message was sent: `[days from today, 'HH:mm']`, or minutes before now (for today's messages). */
type When = [offset: number, time: string] | number;

interface ConversationRow {
  key: string;
  studioId: string;
  studioName: string;
  customerUserId: string;
  customerName: string;
  messages: [side: ChatSide, when: When, body: string][];
  /** How many of the newest messages each side hasn't read yet. */
  unreadByCustomer: number;
  unreadByStudio: number;
}

const CONVERSATIONS: ConversationRow[] = [
  {
    key: 'marta-mokotow',
    studioId: STUDIO.full,
    studioName: 'Auto Spa Mokotów',
    customerUserId: USER.customer,
    customerName: 'Marta Zielińska',
    messages: [
      [
        'Customer',
        [-2, '18:12'],
        'Dzień dobry, czy przy praniu tapicerki da się też wyczyścić podsufitkę? Mam plamę nad tylną kanapą.',
      ],
      [
        'Studio',
        [-2, '18:40'],
        'Dzień dobry! Tak, podsufitkę czyścimy przy praniu tapicerki. Proszę wspomnieć o plamie przy oddaniu auta.',
      ],
      ['Customer', [-1, '09:05'], 'Super, dziękuję. A ile mniej więcej trwa cała usługa?'],
      ['Studio', 35, 'Przy Corolli około 5 godzin.\nAuto można odebrać tego samego dnia po 17:00.'],
    ],
    unreadByCustomer: 1,
    unreadByStudio: 0,
  },
  {
    key: 'piotr-mokotow',
    studioId: STUDIO.full,
    studioName: 'Auto Spa Mokotów',
    customerUserId: stableId('user:chat-piotr'),
    customerName: 'Piotr Kowalczyk',
    messages: [
      ['Customer', 180, 'Cześć, macie wolny termin na korektę lakieru w przyszłym tygodniu?'],
      ['Customer', 176, 'Chodzi o czarne BMW serii 3, sporo rys po myjni automatycznej.'],
    ],
    unreadByCustomer: 0,
    unreadByStudio: 2,
  },
  {
    key: 'ewa-mokotow',
    studioId: STUDIO.full,
    studioName: 'Auto Spa Mokotów',
    customerUserId: stableId('user:chat-ewa'),
    customerName: 'Ewa Nowicka',
    messages: [
      ['Customer', [-5, '12:30'], 'Czy mogę zostawić auto dzień wcześniej, wieczorem?'],
      ['Studio', [-5, '13:02'], 'Jasne, jesteśmy do 19:00. Kluczyki proszę zostawić na recepcji.'],
      ['Customer', [-5, '13:10'], 'Dziękuję, do zobaczenia!'],
    ],
    unreadByCustomer: 0,
    unreadByStudio: 0,
  },
  {
    key: 'marta-perla',
    studioId: partnerId('perla'),
    studioName: 'Perła Car Care',
    customerUserId: USER.customer,
    customerName: 'Marta Zielińska',
    messages: [
      ['Customer', [-6, '16:45'], 'Dzień dobry, czy ozonowanie można zrobić od ręki, bez wcześniejszego umawiania?'],
      ['Studio', [-6, '17:20'], 'Dzień dobry, najlepiej umówić się dzień wcześniej, zajmuje to około godziny.'],
    ],
    unreadByCustomer: 0,
    unreadByStudio: 0,
  },
];

const sentAt = (today: string, when: When) =>
  typeof when === 'number' ? plusMinutes(new Date().toISOString(), -when) : at(today, when[0], when[1]);

/** Sample chats: the busy studio's inbox (one unread from a new customer) and the demo customer's conversations. */
export function seedChat(today: string): { conversations: ChatConversation[]; messages: ChatMessage[] } {
  const conversations: ChatConversation[] = [];
  const messages: ChatMessage[] = [];
  for (const row of CONVERSATIONS) {
    const id = stableId(`conversation:${row.key}`);
    const rows = row.messages.map(([side, when, body], i): ChatMessage => ({
      id: stableId(`message:${row.key}:${i}`),
      conversationId: id,
      side,
      body,
      sentAt: sentAt(today, when),
      clientMessageId: stableId(`client-message:${row.key}:${i}`),
    }));
    // A side has read everything up to the last message before its unread ones (its own messages count as read).
    const readUpTo = (unread: number) => rows[rows.length - 1 - unread]?.sentAt ?? null;
    const last = rows[rows.length - 1];
    conversations.push({
      id,
      studioId: row.studioId,
      customerUserId: row.customerUserId,
      studioName: row.studioName,
      customerName: row.customerName,
      createdAt: rows[0].sentAt,
      lastMessageAt: last.sentAt,
      lastMessagePreview: last.body.replace(/\s*\n\s*/g, ' '),
      customerReadUpTo: readUpTo(row.unreadByCustomer),
      studioReadUpTo: readUpTo(row.unreadByStudio),
    });
    messages.push(...rows);
  }
  return { conversations, messages };
}
