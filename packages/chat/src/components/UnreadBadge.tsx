import { cn } from '@detaileed/ui';

/** The number of unread messages in an inverted pill (99+ above 99). */
export function UnreadBadge({ count, className }: { count: number; className?: string }) {
  return (
    <span
      aria-label={`Nieprzeczytane: ${count}`}
      className={cn(
        'inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1.5 font-mono text-xs tabular-nums text-primary-foreground',
        className,
      )}
    >
      {count > 99 ? '99+' : count}
    </span>
  );
}
