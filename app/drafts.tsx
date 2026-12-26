'use client';
import { useEffect, useRef, useState } from 'react';
import { draftSchema, expires, type Draft } from '../lib/workflow';

const prefix = 'briefready:v1:';
export type Snapshot = Omit<Draft, 'name' | 'days' | 'saved' | 'auto'>;
type Ask = (q: { title: string; body: string; confirm: string }) => Promise<boolean>;

export default function Library({
  snapshot,
  dirty,
  tab,
  open,
  onSaved,
  busy,
  ask,
}: {
  snapshot: Snapshot | null;
  dirty: boolean;
  tab: Draft['tab'];
  open: (d: Draft) => void;
  onSaved: (s: Snapshot) => void;
  busy: boolean;
  ask: Ask;
}) {
  const [list, setList] = useState<Draft[]>([]);
  const [message, setMessage] = useState('');
  const [name, setName] = useState('');
  const [days, setDays] = useState(7);
  const [auto, setAuto] = useState(false);
  const current = list.find((d) => d.id === snapshot?.id);

  function refresh() {
    try {
      const entries: Draft[] = [];
      for (const key of Object.keys(localStorage).filter((k) => k.startsWith(prefix))) {
        try {
          const d = draftSchema.parse(JSON.parse(localStorage.getItem(key) ?? 'null'));
          if (key !== prefix + d.id) continue;
          if (expires(d) <= Date.now()) localStorage.removeItem(key);
          else entries.push(d);
        } catch {
          setMessage('A damaged draft could not be opened. Your other drafts are fine.');
        }
      }
      setList(entries.sort((a, b) => b.saved - a.saved));
    } catch {
      setMessage('Browser storage is unavailable. You can still download your review.');
    }
  }
  useEffect(() => {
    refresh();
    window.addEventListener('storage', refresh);
    const timer = setInterval(refresh, 60000);
    return () => {
      clearInterval(timer);
      window.removeEventListener('storage', refresh);
    };
  }, []);
  useEffect(() => {
    setName(current?.name ?? '');
    setDays(current?.days ?? 7);
    setAuto(current?.auto ?? false);
    // Keep any warning found while loading; clear messages once another review opens.
    if (snapshot) setMessage('');
  }, [snapshot?.id]);

  function save(patch: { days?: number; auto?: boolean } = {}, quiet = false) {
    if (!snapshot) return;
    try {
      const d = draftSchema.parse({
        ...snapshot,
        tab,
        name: name.trim() || snapshot.source.slice(0, 50).trim(),
        days,
        auto,
        saved: Date.now(),
        ...patch,
      });
      localStorage.setItem(prefix + d.id, JSON.stringify(d));
      refresh();
      setName(d.name);
      onSaved(snapshot);
      setMessage(quiet ? 'Changes saved automatically.' : 'Saved in this browser.');
    } catch {
      setMessage('Could not save. Browser storage may be full or blocked. Download a copy instead.');
    }
  }

  // Automatic saving starts only when the user ticks the box on a draft they already saved.
  const latest = useRef(save);
  latest.current = save;
  useEffect(() => {
    if (!auto || !dirty || !current || busy) return;
    const timer = setTimeout(() => latest.current({}, true), 800);
    return () => clearTimeout(timer);
  }, [auto, dirty, snapshot, current?.id, busy]);

  return (
    <section className="panel library" aria-labelledby="draftsTitle">
      <div className="panelHead">
        <h2 id="draftsTitle">Saved drafts</h2>
        <span className="count">{list.length ? `${list.length} in this browser` : 'None yet'}</span>
      </div>
      {snapshot && (
        <>
          <div className="saveRow">
            <label className="field grow">
              Draft name
              <input
                placeholder="Optional"
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label className="field">
              Delete after
              <select value={days} onChange={(e) => setDays(+e.target.value)}>
                {[1, 7, 30, 90].map((n) => (
                  <option key={n} value={n}>
                    {n} day{n > 1 ? 's' : ''}
                  </option>
                ))}
              </select>
            </label>
            <button className="secondary" disabled={busy} onClick={() => save()}>
              {current ? 'Save changes' : 'Save draft'}
            </button>
          </div>
          {current && (
            <label className="check">
              <input
                type="checkbox"
                checked={auto}
                disabled={busy}
                onChange={(e) => {
                  setAuto(e.target.checked);
                  save({ auto: e.target.checked });
                }}
              />
              Save further changes automatically
            </label>
          )}
        </>
      )}
      <p role="status" className="saveState">
        {message || (snapshot && dirty ? 'This review is not saved. It will be lost if you close the page.' : '')}
      </p>
      {list.map((d) => (
        <div className="saved" key={d.id}>
          <div>
            <strong>{d.name}</strong>
            {d.id === snapshot?.id && <span className="openTag">Open now</span>}
            <br />
            <span className="muted">
              Expires on {new Date(expires(d)).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
            </span>
          </div>
          <button
            className="link"
            aria-label={'Open ' + d.name}
            disabled={busy}
            onClick={async () => {
              if (expires(d) <= Date.now()) return refresh();
              if (
                !dirty ||
                (await ask({
                  title: 'Open this draft?',
                  body: 'Your unsaved changes to the current review will be lost.',
                  confirm: 'Open draft',
                }))
              )
                open(d);
            }}
          >
            Open
          </button>
          <button
            className="link danger"
            aria-label={'Delete ' + d.name}
            disabled={busy}
            onClick={async () => {
              if (
                !(await ask({
                  title: `Delete “${d.name}”?`,
                  body: 'The saved copy is removed from this browser and cannot be recovered. A review that is open stays on screen.',
                  confirm: 'Delete draft',
                }))
              )
                return;
              try {
                localStorage.removeItem(prefix + d.id);
                if (d.id === snapshot?.id) setAuto(false);
                refresh();
                setMessage('Draft deleted.');
              } catch {
                setMessage('Could not delete the draft.');
              }
            }}
          >
            Delete
          </button>
        </div>
      ))}
      <p className="fine">
        Drafts are kept only when you save them, and only in this browser. Anyone using this browser profile can
        open them.
      </p>
    </section>
  );
}
