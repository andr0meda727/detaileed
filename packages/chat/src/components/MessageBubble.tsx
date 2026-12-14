import type { ReactNode } from 'react';
import { cn } from '@detaileed/ui';

interface MessageBubbleProps {
  /** Written by this side: on the right, in the inverted colours. */
  mine: boolean;
  body: string;
  /** The line under the bubble (time, "Przeczytano", a failed send's actions); omitted inside a run of messages. */
  meta?: ReactNode;
}

/** One message. Line breaks are kept and long words wrap, so pasted links don't widen the thread. */
export function MessageBubble({ mine, body, meta }: MessageBubbleProps) {
  return (
    <div className={cn('flex max-w-[85%] flex-col gap-1 sm:max-w-[75%]', mine ? 'items-end self-end' : 'items-start')}>
      <p
        className={cn(
          'whitespace-pre-wrap rounded-lg px-3 py-2 text-sm leading-relaxed [overflow-wrap:anywhere]',
          mine ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground',
        )}
      >
        {body}
      </p>
      {meta && <div className="flex items-center gap-1.5 px-1 text-xs text-faint">{meta}</div>}
    </div>
  );
}
