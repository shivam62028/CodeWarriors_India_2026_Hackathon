'use client';
import { useState } from 'react';
import type { Question } from '../lib/review';
import { voteKey, type Answer, type Answers, type Row, type Votes } from '../lib/workflow';

const levels = ['Resolve first', 'Needed for a quote', 'Needed to plan', 'Refinement'];
const hints: Partial<Record<Row['topic'], string>> = {
  scope: 'One page or feature per line. Each becomes a task.',
  timing: 'For example: 15 March 2027',
  budget: 'For example: ₹40,000 to ₹50,000',
};

function AnswerForm({ row, save, cancel }: { row: Row; save: (a: Answer) => void; cancel: () => void }) {
  const [text, setText] = useState('');
  const [scope, setScope] = useState<'in' | 'out' | ''>('');
  const include = row.topic === 'include';
  const ready = include ? Boolean(scope) : Boolean(text.trim());
  return (
    <form
      className="answerForm"
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) save(include ? { text: text.trim(), scope: scope as 'in' | 'out' } : { text: text.trim() });
      }}
    >
      {include && (
        <fieldset className="scopeChoice">
          <legend>The client wants this</legend>
          {(['in', 'out'] as const).map((s) => (
            <label key={s}>
              <input type="radio" name={'scope-' + row.id} checked={scope === s} onChange={() => setScope(s)} />
              {s === 'in' ? 'In scope' : 'Out of scope'}
            </label>
          ))}
        </fieldset>
      )}
      <label className="field">
        {include ? 'Note (optional)' : 'Client’s answer'}
        <textarea
          rows={2}
          autoFocus={!include}
          maxLength={1000}
          value={text}
          placeholder={hints[row.topic]}
          onChange={(e) => setText(e.target.value)}
        />
      </label>
      <button className="primary small" disabled={!ready}>
        Save answer
      </button>
      <button type="button" className="link" onClick={cancel}>
        Cancel
      </button>
    </form>
  );
}

export default function Questions({
  rows,
  questions,
  answers,
  votes,
  first,
  disabled,
  editText,
  remove,
  add,
  answer,
  reopen,
  vote,
  resetVotes,
  pin,
  showConflict,
}: {
  rows: Row[];
  questions: Question[];
  answers: Answers;
  votes: Votes;
  first: string | null;
  disabled: boolean;
  editText: (id: string, text: string) => void;
  remove: (id: string) => void;
  add: () => void;
  answer: (id: string, a: Answer) => void;
  reopen: (id: string) => void;
  vote: (row: Row, value: 1 | -1) => void;
  resetVotes: () => void;
  pin: (id: string) => void;
  showConflict: (id: string) => void;
}) {
  const [answering, setAnswering] = useState<string | null>(null);
  const done = questions.filter((q) => answers[q.id]);
  return (
    <>
      <p className="lead">
        The most useful questions come first. Mark one as useful or less useful to change the order. BriefReady
        remembers your preference for each type of question in this browser.
      </p>
      {Object.keys(votes).length > 0 && (
        <p className="fine">
          Order adjusted by your feedback.{' '}
          <button className="link" onClick={resetVotes}>
            Reset to the standard order
          </button>
        </p>
      )}
      {rows.length === 0 && <p className="allDone">Every question has an answer.</p>}
      <ol className="questionList">
        {rows.map((row, n) => {
          const liked = votes[row.topic === 'conflict' ? '' : voteKey(row)];
          return (
            <li key={row.id}>
              <div className="why">
                <span className={`level level${row.priority}`}>
                  {first === row.id ? 'Asked first' : levels[row.priority]}
                </span>
                <span>
                  Unlocks: <strong>{row.decision}</strong>
                </span>
              </div>
              <textarea
                className="questionText"
                rows={1}
                aria-label={'Question ' + (n + 1)}
                aria-invalid={!row.text.trim()}
                maxLength={400}
                disabled={disabled}
                value={row.text}
                onChange={(e) => editText(row.id, e.target.value)}
              />
              {answering === row.id ? (
                <AnswerForm
                  row={row}
                  cancel={() => setAnswering(null)}
                  save={(a) => {
                    answer(row.id, a);
                    setAnswering(null);
                  }}
                />
              ) : (
                <div className="questionActions">
                  {row.topic === 'conflict' ? (
                    <button className="secondary small" onClick={() => showConflict(row.id)}>
                      Settle this conflict
                    </button>
                  ) : (
                    <button className="secondary small" disabled={disabled} onClick={() => setAnswering(row.id)}>
                      Record answer
                    </button>
                  )}
                  <button className="link" aria-pressed={first === row.id} onClick={() => pin(row.id)}>
                    {first === row.id ? 'Undo ask first' : 'Ask first'}
                  </button>
                  {row.topic !== 'conflict' && (
                    <>
                      <span className="votes" role="group" aria-label="Was this question useful?">
                        <button aria-pressed={liked === 1} onClick={() => vote(row, 1)}>
                          Useful
                        </button>
                        <button aria-pressed={liked === -1} onClick={() => vote(row, -1)}>
                          Less useful
                        </button>
                      </span>
                      <button
                        className="remove"
                        disabled={disabled}
                        aria-label={'Remove question ' + (n + 1)}
                        onClick={() => remove(row.id)}
                      >
                        ×
                      </button>
                    </>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>
      <button className="addButton" disabled={disabled} onClick={add}>
        + Add question
      </button>
      {done.length > 0 && (
        <section className="answered" aria-label="Answered questions">
          <h3>Answered</h3>
          <ul>
            {done.map((q) => (
              <li key={q.id}>
                <div>
                  <span className="muted">{q.text}</span>
                  <br />
                  {[
                    answers[q.id].scope && (answers[q.id].scope === 'in' ? 'In scope' : 'Out of scope'),
                    answers[q.id].text,
                  ]
                    .filter(Boolean)
                    .join('. ')}
                </div>
                <button className="link" disabled={disabled} aria-label={'Reopen: ' + q.text} onClick={() => reopen(q.id)}>
                  Reopen
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
