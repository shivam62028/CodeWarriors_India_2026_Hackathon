'use client';
import { useCallback, useRef, useState } from 'react';

type Ask = { title: string; body: string; confirm: string };

// An in-page replacement for window.confirm. `ask` resolves to true only if the user confirms.
export function useDialog() {
  const box = useRef<HTMLDialogElement>(null);
  const done = useRef<(ok: boolean) => void>(() => {});
  const [content, setContent] = useState<Ask>({ title: '', body: '', confirm: 'Continue' });
  const ask = useCallback((next: Ask) => {
    setContent(next);
    if (!box.current?.open) box.current?.showModal();
    return new Promise<boolean>((resolve) => (done.current = resolve));
  }, []);
  const finish = (ok: boolean) => {
    done.current(ok);
    done.current = () => {};
    box.current?.close();
  };
  const dialog = (
    <dialog ref={box} className="dialog" aria-labelledby="dialogTitle" aria-describedby="dialogBody" onClose={() => finish(false)}>
      <h2 id="dialogTitle">{content.title}</h2>
      <p id="dialogBody">{content.body}</p>
      <div className="dialogActions">
        <button className="secondary" autoFocus onClick={() => finish(false)}>
          Cancel
        </button>
        <button className="primary" onClick={() => finish(true)}>
          {content.confirm}
        </button>
      </div>
    </dialog>
  );
  return { ask, dialog };
}
