'use client';
import { useState, useEffect } from 'react';
import { draftSchema, expires, type Draft } from '../lib/workflow';

const prefix = 'briefready:v1:';
export default function Library({
  snapshot,
  open,
  busy,
}: {
  snapshot: Omit<Draft, 'name' | 'days' | 'saved'> | null;
  open: (d: Draft) => void;
  busy: boolean;
}) {
  const [list, setList] = useState<Draft[]>([]);
  const [message, setMessage] = useState('');
  const [name, setName] = useState('');
  const [days, setDays] = useState(7);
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
          setMessage('A damaged draft could not be opened. Other reviews are available.');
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
    const d = list.find((d) => d.id === snapshot?.id);
    setName(d?.name ?? '');
    setDays(d?.days ?? 7);
    setMessage('');
  }, [snapshot?.id]);
  function save() {
    if (!snapshot) return;
    try {
      const d = draftSchema.parse({
        ...snapshot,
        name: name.trim() || snapshot.source.slice(0, 50),
        days,
        saved: Date.now(),
      });
      localStorage.setItem(prefix + d.id, JSON.stringify(d));
      refresh();
      setName(d.name);
      setMessage('Saved on this device. Save again after changes.');
    } catch {
      setMessage('Could not save. Check browser storage or download a copy.');
    }
  }
  return (
    <section className="panel library">
      <div className="panelHead">
        <h2>Local drafts ({list.length})</h2>
      </div>
      <p className="fine">
        Only saved reviews survive a refresh. Anyone using this browser profile can read them. Expired drafts
        are cleared when BriefReady is open.
      </p>
      {snapshot && (
        <div className="saveRow">
          <input
            aria-label="Draft name"
            placeholder="Draft name (optional)"
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <select aria-label="Keep draft for" value={days} onChange={(e) => setDays(+e.target.value)}>
            {[1, 7, 30, 90].map((n) => (
              <option key={n} value={n}>
                Keep {n} day{n > 1 ? 's' : ''}
              </option>
            ))}
          </select>
          <button className="secondary" disabled={busy} onClick={save}>
            Save draft
          </button>
        </div>
      )}
      <div role="status">{message}</div>
      {list.map((d) => (
        <div className="saved" key={d.id}>
          <div>
            <strong>{d.name}</strong>
            <br />
            Expires {new Date(expires(d)).toLocaleString()}
          </div>
          <button
            className="link"
            disabled={busy}
            onClick={() => {
              if (expires(d) <= Date.now()) {
                refresh();
                return;
              }
              if (!snapshot || confirm('Open this saved version? Unsaved edits will be replaced.')) open(d);
            }}
          >
            Open
          </button>
          <button
            className="link"
            disabled={busy}
            onClick={() => {
              if (!confirm('Delete this saved copy? Any open review stays on screen.')) return;
              try {
                localStorage.removeItem(prefix + d.id);
                refresh();
                setMessage('Saved copy deleted.');
              } catch {
                setMessage('Could not delete the saved copy.');
              }
            }}
          >
            Delete
          </button>
        </div>
      ))}
    </section>
  );
}
