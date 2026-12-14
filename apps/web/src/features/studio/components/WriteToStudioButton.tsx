'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { MessagesSquare } from 'lucide-react';
import { Button } from '@detaileed/ui';
import { signInPath } from '@/features/auth';
import { writeToStudioPath } from '@/features/chat';
import { getSupabase } from '@/shared/lib/supabase/client';

/**
 * Opens the conversation with the studio in the customer's messages. Someone signed out signs in first and comes
 * back to it (the account pages would otherwise send them to /account after signing in).
 */
export function WriteToStudioButton({ studioId }: { studioId: string }) {
  const router = useRouter();
  const [going, setGoing] = useState(false);

  const write = async () => {
    setGoing(true);
    const target = writeToStudioPath(studioId);
    const { data } = await getSupabase().auth.getSession();
    router.push(data.session ? target : signInPath(target));
  };

  return (
    <Button variant="secondary" icon={MessagesSquare} loading={going} onClick={() => void write()}>
      Napisz wiadomość
    </Button>
  );
}
