import { useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { SendHorizontal } from 'lucide-react';
import { Button, Textarea } from '@detaileed/ui';
import { MAX_MESSAGE_LENGTH } from '../model/types';

/** The counter appears this close to the limit. */
const COUNTER_FROM = MAX_MESSAGE_LENGTH - 200;
/** The field grows with the text up to about six lines, then scrolls. */
const MAX_HEIGHT_PX = 160;

interface MessageComposerProps {
  onSend: (body: string) => void;
  /** E.g. "Napisz do Auto Spa Mokotów". */
  label: string;
}

/** The field under a thread: Enter sends, Shift+Enter starts a new line; the text is trimmed as the API stores it. */
export function MessageComposer({ onSend, label }: MessageComposerProps) {
  const [text, setText] = useState('');
  const field = useRef<HTMLTextAreaElement>(null);
  const length = text.trim().length;
  const tooLong = length > MAX_MESSAGE_LENGTH;
  const canSend = length > 0 && !tooLong;

  const fit = (el: HTMLTextAreaElement) => {
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, MAX_HEIGHT_PX)}px`;
  };

  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    if (!canSend) return;
    onSend(text.trim());
    setText('');
    if (field.current) {
      field.current.style.height = 'auto';
      field.current.focus();
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    // Not while an input method is composing a character (Enter confirms it there).
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit();
    }
  };

  return (
    <form onSubmit={submit} className="flex items-end gap-2 border-t border-border p-3">
      <div className="min-w-0 flex-1">
        <Textarea
          ref={field}
          aria-label={label}
          placeholder="Napisz wiadomość…"
          rows={1}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            fit(e.target);
          }}
          onKeyDown={onKeyDown}
          // Only while too long: an `error` prop, even undefined, reserves a line under the field and lifts it off the button.
          {...(tooLong && { error: `Wiadomość może mieć najwyżej ${MAX_MESSAGE_LENGTH} znaków.` })}
          className="min-h-9 resize-none py-1.5"
        />
        {length >= COUNTER_FROM && !tooLong && (
          <p className="mt-1 text-right font-mono text-xs tabular-nums text-faint">
            {length}/{MAX_MESSAGE_LENGTH}
          </p>
        )}
      </div>
      <Button type="submit" icon={SendHorizontal} aria-label="Wyślij" disabled={!canSend} />
    </form>
  );
}
