'use client';
import type { Conflict } from '../lib/workflow';

export default function Conflicts({
  conflicts,
  disabled,
  change,
}: {
  conflicts: Conflict[];
  disabled: boolean;
  change: (n: number, patch: Partial<Conflict>) => void;
}) {
  return conflicts.map((c, n) => (
    <section key={n} className={`conflict${c.applied ? ' settled' : ''}`} aria-label={`Conflict: ${c.title}`}>
      <h3>
        {c.title}
        <small>{c.applied ? 'Decision recorded' : 'The message contradicts itself'}</small>
      </h3>
      <fieldset disabled={c.applied || disabled}>
        <legend>1. Which statement applies?</legend>
        <div className="options">
          {c.options.map((o) => (
            <label key={o.id}>
              <input
                type="radio"
                name={'decision' + n}
                checked={c.choice === o.id}
                onChange={() => change(n, { choice: o.id })}
              />
              <span>
                {c.title === 'Project type' && <strong>{o.category}</strong>}“{o.quote}”
              </span>
            </label>
          ))}
        </div>
        <label className="field">
          2. What did the client say?
          <textarea
            rows={2}
            value={c.answer}
            maxLength={500}
            onChange={(e) => change(n, { answer: e.target.value })}
            placeholder="For example: confirmed by phone on Monday"
          />
        </label>
      </fieldset>
      <div className="conflictActions">
        <button
          className={c.applied ? 'secondary' : 'primary'}
          disabled={disabled || !c.choice || !c.answer.trim()}
          onClick={() => change(n, { applied: !c.applied })}
        >
          {c.applied ? 'Reopen decision' : 'Apply decision'}
        </button>
        {!c.applied && (!c.choice || !c.answer.trim()) && (
          <span className="muted">Choose a statement and add the client’s answer to continue.</span>
        )}
      </div>
    </section>
  ));
}
