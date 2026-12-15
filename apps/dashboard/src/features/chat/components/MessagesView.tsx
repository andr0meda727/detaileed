import { getRouteApi } from '@tanstack/react-router';
import { ChatInbox } from '@detaileed/chat';
import { GlobalHeader } from '@/shared/ui/GlobalHeader';
import { useStudioTimeZone } from '@/features/studios';

const routeApi = getRouteApi('/_signed-in/s/$studioId/messages');

/** The studio's conversations with customers; the open one lives in the URL (`?conversation=`). */
export function MessagesView() {
  const { conversation } = routeApi.useSearch();
  const navigate = routeApi.useNavigate();
  const timeZone = useStudioTimeZone();

  return (
    <div className="flex flex-col">
      <GlobalHeader title="Wiadomości" subtitle="Rozmowy z klientami, którzy piszą do studia przez Detaileed" />
      <ChatInbox
        side="Studio"
        selectedId={conversation ?? null}
        onSelect={(id) => navigate({ search: { conversation: id ?? undefined } })}
        timeZone={timeZone}
        emptyMessage="Nie ma jeszcze rozmów. Klienci piszą z profilu studia na mapie, a Ty możesz napisać do klienta z jego zapytania o rezerwację."
        // The thread scrolls inside: the inbox fills the screen below the header.
        className="h-[calc(100dvh-13rem)] min-h-[28rem]"
      />
    </div>
  );
}
