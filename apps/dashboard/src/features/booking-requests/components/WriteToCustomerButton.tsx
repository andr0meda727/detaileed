import { useNavigate } from '@tanstack/react-router';
import { MessagesSquare } from 'lucide-react';
import { useOpenCustomerConversation } from '@detaileed/chat';
import { getApiErrorMessage } from '@detaileed/domain/apiErrors';
import { Button, useToast } from '@detaileed/ui';
import { useStudio } from '@/features/studios';

/** Opens (or reopens) the conversation with the customer who sent the request, in the studio's messages. */
export function WriteToCustomerButton({ requestId }: { requestId: string }) {
  const { selectedStudio } = useStudio();
  const navigate = useNavigate();
  const { addToast } = useToast();
  const open = useOpenCustomerConversation();

  const write = async () => {
    if (!selectedStudio) return;
    try {
      const conversation = await open.mutateAsync(requestId);
      await navigate({
        to: '/s/$studioId/messages',
        params: { studioId: selectedStudio.studioId },
        search: { conversation: conversation.id },
      });
    } catch (err) {
      addToast(getApiErrorMessage(err, 'Nie udało się otworzyć rozmowy.'), 'error');
    }
  };

  return (
    <Button variant="secondary" size="sm" icon={MessagesSquare} loading={open.isPending} onClick={() => void write()}>
      Napisz do klienta
    </Button>
  );
}
