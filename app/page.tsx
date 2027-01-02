'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  hasValidEvidence,
  makeBrief,
  makeChecklist,
  makeMessage,
  reviewRequest,
  type Item,
  type Question,
  type Review,
} from '../lib/review';
import {
  prepare,
  project,
  ranked,
  readiness,
  voteKey,
  type Answers,
  type Conflict,
  type Draft,
  type Votes,
} from '../lib/workflow';
import Conflicts from './conflicts';
import { useDialog } from './dialog';
import Library, { type Snapshot } from './drafts';
import Findings, { hints, labels, order } from './findings';
import Questions from './questions';
import Access from './access';

const examples = [
  {
    name: 'Bakery website',
    text: 'Build a modern website quickly for my bakery. Add a Menu page and a Contact page. We will supply the photos.',
  },
  {
    name: 'Conflicting instructions',
    text: 'Build a bakery website. Add a Menu page. Include payments. Do not add payments. Launch on 5 January. Launch on 2 January. We will provide the photos.',
  },
  {
    name: 'Gym app',
    text: 'Hi, we need an app for our gym where members can book classes and pay online. Maybe add a newsletter later. Budget is around ₹50,000. Need it by January 15th.',
  },
];
type Output = 'brief' | 'checklist' | 'questions';
const outputNames: Record<Output, string> = {
  brief: 'Project brief',
  checklist: 'Checklist',
  questions: 'Client message',
};
const outputs = Object.keys(outputNames) as Output[];
const votesKey = 'briefready:votes:v1';

// Highlight every quoted phrase inside the original request, coloured by its status.
// Confirmed quotes are underlined and unclear quotes highlighted; the two can overlap.
function annotate(source: string, items: Item[]): ReactNode[] {
  const flags = Array.from({ length: source.length }, () => ({
    confirmed: [] as string[],
    unclear: [] as string[],
  }));
  for (const item of items) {
    if (item.status === 'missing' || !item.quote) continue;
    const start = source.indexOf(item.quote);
    if (start < 0) continue;
    for (let i = start; i < start + item.quote.length; i++) flags[i][item.status].push(item.category);
  }
  const key = (i: number) => `${flags[i].confirmed.join('|')}#${flags[i].unclear.join('|')}`;
  const nodes: ReactNode[] = [];
  let start = 0;
  for (let i = 1; i <= source.length; i++) {
    if (i < source.length && key(i) === key(start)) continue;
    const { confirmed, unclear } = flags[start];
    const piece = source.slice(start, i);
    if (!confirmed.length && !unclear.length) nodes.push(piece);
    else
      nodes.push(
        <mark
          key={start}
          className={`mark${confirmed.length ? ' confirmed' : ''}${unclear.length ? ' unclear' : ''}`}
          title={[...confirmed.map((c) => `Confirmed: ${c}`), ...unclear.map((c) => `Unclear: ${c}`)].join('\n')}
        >
          {piece}
        </mark>,
      );
    start = i;
  }
  return nodes;
}

export default function Home() {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState<'' | 'rules' | 'ai'>('');
  const [aiEnabled, setAiEnabled] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState<{ text: string; undo?: Review; rebuild?: boolean } | null>(null);

  // The review being worked on. Together these make up a saved draft.
  const [id, setId] = useState('');
  const [source, setSource] = useState('');
  const [review, setReview] = useState<Review | null>(null);
  const [conflicts, setConflicts] = useState<Conflict[]>([]);
  const [answers, setAnswers] = useState<Answers>({});
  const [first, setFirst] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Partial<Record<Output, string>>>({});
  const [tab, setTab] = useState<Output>('brief');
  const [savedState, setSavedState] = useState('');

  const [votes, setVotes] = useState<Votes>({});
  const [reached, setReached] = useState(false); // the user has got as far as the documents
  const column = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const { ask, dialog } = useDialog();

  const rows = useMemo(
    () => (review ? ranked(review, conflicts, first, answers, votes) : []),
    [review, conflicts, first, answers, votes],
  );
  const result = useMemo(
    () => (review ? project(review, conflicts, answers) : { items: [], record: '' }),
    [review, conflicts, answers],
  );
  const texts = rows.map((r) => r.text.trim()).filter(Boolean);
  const generated: Record<Output, string> = {
    brief: review ? makeBrief(result.items, texts) + result.record : '',
    checklist: review ? makeChecklist(result.items) : '',
    questions: makeMessage(texts),
  };
  const output = drafts[tab] ?? generated[tab];
  const status = readiness(result.items, conflicts);

  const snapshot = useMemo<Snapshot | null>(
    () => (review ? { id, source, review, drafts, tab: 'brief', conflicts, first, answers } : null),
    [id, source, review, drafts, conflicts, first, answers],
  );
  const dirty = Boolean(snapshot && JSON.stringify(snapshot) !== savedState);
  const markSaved = useCallback((s: Snapshot) => setSavedState(JSON.stringify(s)), []);

  const invalid = (review?.items ?? []).filter(
    (i) => !hasValidEvidence(source, i) || !i.detail.trim() || !i.category.trim(),
  );
  const canReview = !busy && text.trim().length >= 5 && text.trim().length <= 5000 && /[a-zA-Z]{2}/.test(text);
  const stale = Boolean(review && text.trim() !== source);
  const blankQuestion = rows.some((q) => !q.text.trim());
  const canShare = !busy && !stale && !(blankQuestion && tab !== 'checklist') && !invalid.length && Boolean(output.trim());
  const canDownload = canShare && !blankQuestion && outputs.every((o) => (drafts[o] ?? generated[o]).trim());

  function jump(to: string) {
    document.getElementById(to)?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }

  useEffect(() => {
    fetch('/api/review', { cache: 'no-store' })
      .then((response) => response.json())
      .then((data) => setAiEnabled(data.aiAvailable === true))
      .catch(() => {});
    try {
      const stored = JSON.parse(localStorage.getItem(votesKey) ?? '{}');
      if (stored && typeof stored === 'object')
        setVotes(Object.fromEntries(Object.entries(stored).filter(([, v]) => v === 1 || v === -1)) as Votes);
    } catch {
      /* Feedback is optional; start with the standard order. */
    }
  }, []);
  useEffect(() => {
    if (!id) return;
    heading.current?.focus({ preventScroll: true });
    document.getElementById('results')?.scrollIntoView({ block: 'start' });
  }, [id]);
  // Keep the left column in view while scrolling, even when it is taller than the window.
  useEffect(() => {
    const el = column.current;
    if (!el) return;
    const place = () => (el.style.top = Math.min(20, innerHeight - el.offsetHeight - 20) + 'px');
    const watch = new ResizeObserver(place);
    watch.observe(el);
    window.addEventListener('resize', place);
    return () => {
      watch.disconnect();
      window.removeEventListener('resize', place);
    };
  }, []);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), toast.undo || toast.rebuild ? 9000 : 5000);
    return () => clearTimeout(timer);
  }, [toast]);

  function load(next: { id: string; source: string; review: Review; conflicts: Conflict[] }) {
    setId(next.id);
    setSource(next.source);
    setText(next.source);
    setReview(next.review);
    setConflicts(next.conflicts);
    setError('');
    setToast(null);
    setReached(false);
  }
  function restore(d: Draft) {
    load(d);
    setAnswers(d.answers);
    setFirst(d.first);
    setDrafts(d.drafts);
    setTab(d.tab);
    markSaved({
      id: d.id,
      source: d.source,
      review: d.review,
      drafts: d.drafts,
      tab: 'brief',
      conflicts: d.conflicts,
      first: d.first,
      answers: d.answers,
    });
    setToast({ text: `Opened “${d.name}”.` });
  }

  async function analyze(mode: 'rules' | 'ai') {
    if (!canReview) return;
    const submitted = text.trim();
    if (review && submitted === source && mode === (review.method ?? 'rules')) return jump('reviewTitle');
    if (
      review &&
      !(await ask({
        title: 'Replace the current review?',
        body: dirty
          ? 'Your unsaved findings, answers and edits will be lost. Save a draft first if you want to keep them.'
          : 'A new review starts from the message you entered. Your saved draft is not changed.',
        confirm: 'Start new review',
      }))
    )
      return;
    setError('');
    setBusy(mode);
    let data: Review;
    try {
      const response = await fetch('/api/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(mode === 'ai' ? 38000 : 8000),
        body: JSON.stringify({ text: submitted, mode }),
      });
      const body = await response.json();
      if (response.status === 401) { window.location.assign('/login'); return; }
      if (response.status === 400) {
        setError(body.error || 'Check the request and try again.');
        setBusy('');
        return;
      }
      if (!response.ok || !Array.isArray(body.items)) throw new Error('Unexpected response');
      data = body;
    } catch {
      // The rules also run in the browser, so a lost connection does not stop the review.
      data = {
        ...reviewRequest(submitted),
        method: 'rules',
        notice:
          mode === 'ai'
            ? 'AI suggestions could not be reached. This is the standard review.'
            : 'The server could not be reached, so this review ran in your browser.',
      };
    }
    load({ id: crypto.randomUUID(), source: submitted, ...prepare(data) });
    setAnswers({});
    setFirst(null);
    setDrafts({});
    setTab('brief');
    setBusy('');
  }

  async function reset() {
    if (
      dirty &&
      !(await ask({
        title: 'Clear this review?',
        body: 'Unsaved work will be lost. Saved drafts stay available.',
        confirm: 'Clear review',
      }))
    )
      return;
    setId('');
    setSource('');
    setText('');
    setReview(null);
    setConflicts([]);
    setAnswers({});
    setFirst(null);
    setDrafts({});
    setError('');
    setToast(null);
    setReached(false);
    window.scrollTo(0, 0);
    setTimeout(() => document.getElementById('request')?.focus(), 0);
  }

  // Documents the user has rewritten are never overwritten, so say when they fall behind.
  function recorded(message: string) {
    const edited = outputs.filter((o) => drafts[o] !== undefined).map((o) => outputNames[o].toLowerCase());
    setToast({
      text: edited.length ? `${message} Your edited ${edited.join(' and ')} was not changed.` : message,
      rebuild: edited.length > 0,
    });
  }
  function changeConflict(n: number, patch: Partial<Conflict>) {
    if (patch.applied && first === 'conflict-' + n) setFirst(null);
    setConflicts((all) => all.map((c, i) => (i === n ? { ...c, ...patch } : c)));
    if (patch.applied !== undefined) recorded(patch.applied ? 'Decision recorded.' : 'Decision reopened.');
  }
  const updateItem = (itemId: string, patch: Partial<Item>) =>
    setReview((r) => r && { ...r, items: r.items.map((i) => (i.id === itemId ? { ...i, ...patch } : i)) });
  function removeItem(item: Item) {
    if (!review) return;
    setToast({ text: `Removed ${item.category || 'finding'}.`, undo: review });
    setReview({ ...review, items: review.items.filter((i) => i.id !== item.id) });
  }
  function addItem() {
    const itemId = 'added-' + crypto.randomUUID();
    setReview(
      (r) =>
        r && {
          ...r,
          items: [
            ...r.items,
            {
              id: itemId,
              category: 'New decision',
              status: 'missing',
              detail: 'To be confirmed.',
              quote: '',
              note: 'Added by you.',
              kind: 'decision',
            },
          ],
        },
    );
  }
  function editQuestion(rowId: string, value: string) {
    if (rowId.startsWith('conflict-')) {
      changeConflict(+rowId.slice(9), { question: value });
      return;
    }
    setReview((r) => r && { ...r, questions: r.questions.map((q) => (q.id === rowId ? { ...q, text: value } : q)) });
  }
  function removeQuestion(rowId: string) {
    if (!review) return;
    setToast({ text: 'Removed the question.', undo: review });
    setReview({ ...review, questions: review.questions.filter((q) => q.id !== rowId) });
  }
  function addQuestion() {
    const q: Question = { id: 'added-' + crypto.randomUUID(), text: 'New question?', topic: 'other', items: [] };
    setReview((r) => r && { ...r, questions: [...r.questions, q] });
  }
  function saveVotes(next: Votes) {
    setVotes(next);
    try {
      // Only the type of question is stored, never the client's words.
      const lasting = Object.entries(next).filter(([key]) => !key.startsWith('once:'));
      if (lasting.length) localStorage.setItem(votesKey, JSON.stringify(Object.fromEntries(lasting)));
      else localStorage.removeItem(votesKey);
    } catch {
      /* The order still changes for this visit. */
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(output);
      setToast({ text: `${outputNames[tab]} copied.` });
    } catch {
      setToast({ text: 'Your browser blocked copying. Select the text and copy it by hand.' });
    }
  }
  function download() {
    const content = [
      'BRIEFREADY – PROJECT REVIEW',
      '',
      'ORIGINAL CLIENT REQUEST',
      source,
      '',
      ...outputs.flatMap((o) => [
        ...(o === 'questions' ? ['MESSAGE TO THE CLIENT', ''] : []),
        drafts[o] ?? generated[o],
        '',
      ]),
    ].join('\n');
    const url = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'briefready-project-review.txt';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setToast({ text: 'Review downloaded. Check it before sharing.' });
  }

  const step = !review ? 1 : reached ? 3 : 2;

  return (
    <div className="page">
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className="topbar">
        <div className="shell topbarInner">
          <a className="brand" href="#main" aria-label="BriefReady home">
            <span className="brandMark" aria-hidden="true">
              B
            </span>
            BriefReady
          </a>
          <nav className="topNav" aria-label="Project links">
            <span className="topNote">Drafts stay on this device</span>
            <a href="https://github.com/shivam62028/CodeWarriors_India_2026_Hackathon">Source code</a>
          </nav>
        </div>
      </header>

      <main className="shell" id="main">
        <Access />
        <section className="intro">
          <div>
            <h1>Know what to ask before you quote</h1>
            <p>
              Paste a client’s message. BriefReady shows what they confirmed, what is vague or contradictory, and
              what to ask next. Record their answers to finish the brief.
            </p>
          </div>
          <ol className="steps" aria-label="Progress">
            {['Paste message', 'Settle open points', 'Share brief'].map((label, n) => (
              <li
                key={label}
                className={step === n + 1 ? 'current' : step > n + 1 ? 'done' : ''}
                aria-current={step === n + 1 ? 'step' : undefined}
              >
                <span>{n + 1}</span>
                {label}
              </li>
            ))}
          </ol>
        </section>

        <div className={`workspace${review ? ' reviewed' : ''}`}>
          <div className="requestColumn" ref={column}>
            <section className="panel inputPanel" aria-labelledby="requestTitle">
              <div className="panelHead">
                <h2 id="requestTitle">Client message</h2>
                <span className={`count${text.trim().length > 5000 ? ' over' : ''}`}>
                  {text.trim().length.toLocaleString('en-IN')} of 5,000
                </span>
              </div>
              <>
                  <label className="srOnly" htmlFor="request">
                    Client message
                  </label>
                  <textarea
                    id="request"
                    className="letter"
                    readOnly={Boolean(busy)}
                    aria-describedby="requestHelp"
                    value={text}
                    onChange={(e) => {
                      setText(e.target.value);
                      setError('');
                    }}
                    placeholder="Paste the email or chat message exactly as the client wrote it."
                  />
                  {!text && (
                    <div className="examples">
                      <span>No message handy? Try an example:</span>
                      {examples.map((e) => (
                        <button key={e.name} className="chip" onClick={() => setText(e.text)}>
                          {e.name}
                        </button>
                      ))}
                    </div>
                  )}
                  {text && !busy && !canReview && (
                    <p className="alert" role="status">
                      {text.trim().length > 5000
                        ? `Shorten the message by ${(text.trim().length - 5000).toLocaleString('en-IN')} characters.`
                        : text.trim().length < 5
                          ? 'Add a little more text. A review needs at least 5 characters.'
                          : 'BriefReady reads messages written in English letters. Translate the message first.'}
                    </p>
                  )}
                  {error && (
                    <p role="alert" className="alert error">
                      {error}
                    </p>
                  )}
                  <div className="inputActions">
                    <button className="primary" disabled={!canReview} onClick={() => analyze('rules')}>
                      {busy === 'rules' ? 'Reviewing…' : 'Review message'}
                    </button>
                    {aiEnabled && (
                      <button className="secondary" disabled={!canReview} onClick={() => analyze('ai')}>
                        {busy === 'ai' ? 'Asking Gemini…' : 'Review with AI suggestions'}
                      </button>
                    )}
                    {stale && !busy && (
                      <button className="link" onClick={() => setText(source)}>
                        Undo changes
                      </button>
                    )}
                  </div>
                  <p className="fine" id="requestHelp">
                    Remove passwords and private details first. The standard review uses built-in rules and stores
                    nothing.
                    {aiEnabled && ' The AI option sends the message to Google Gemini, takes a few seconds, and marks its suggestions Unclear until you check them.'}
                  </p>
              </>
            </section>
            {review && (
              <section className="panel sourcePanel" aria-labelledby="sourceTitle">
                <div className="panelHead">
                  <h2 id="sourceTitle">Original request</h2>
                  <span className="count">As reviewed</span>
                </div>
                <blockquote className="letter annotated">{annotate(source, result.items)}</blockquote>
                <ul className="key" aria-label="Highlight key">
                  <li>
                    <span className="swatch confirmed" aria-hidden="true" />
                    Confirmed
                  </li>
                  <li>
                    <span className="swatch unclear" aria-hidden="true" />
                    Unclear
                  </li>
                </ul>
              </section>
            )}
            <Library
              busy={Boolean(busy)}
              snapshot={snapshot}
              dirty={dirty}
              tab={tab}
              open={restore}
              onSaved={markSaved}
              ask={ask}
            />
          </div>

          <div className="resultsColumn" id="results">
            {!review ? (
              <section className="panel" aria-labelledby="howTitle">
                <div className="panelHead">
                  <h2 id="howTitle">What you will get</h2>
                </div>
                <p className="lead">Every point in the message is sorted into one of three groups.</p>
                <table className="legendTable">
                  <tbody>
                    {order.map((s) => (
                      <tr key={s}>
                        <th scope="row">
                          <span className={`tag ${s}`}>{labels[s]}</span>
                        </th>
                        <td>{hints[s]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="emptyNote">
                  Then you get a project brief, a checklist of confirmed work, and a message to send the client with
                  the questions that matter most. Nothing vague is ever listed as agreed work.
                </p>
              </section>
            ) : (
              <>
                <nav className="jump" aria-label="Review sections">
                  <button onClick={() => jump('requestTitle')}>Request</button>
                  <button onClick={() => jump('reviewTitle')}>Findings</button>
                  <button onClick={() => jump('questionsTitle')}>Questions ({rows.length})</button>
                  <button
                    onClick={() => {
                      setReached(true);
                      jump('draftTitle');
                    }}
                  >
                    Documents
                  </button>
                  <button className="newReview" disabled={Boolean(busy)} onClick={reset}>
                    New review
                  </button>
                </nav>

                <section className="panel reviewPanel" aria-labelledby="reviewTitle">
                  <div className="panelHead">
                    <h2 id="reviewTitle" tabIndex={-1} ref={heading}>
                      Findings
                    </h2>
                  </div>
                  <div className={`readiness${status.ready ? ' ready' : ''}`} role="status">
                    <strong>{status.ready ? 'Ready to quote' : 'Not ready to quote'}</strong>
                    <span>
                      {status.ready
                        ? 'Scope, delivery date and budget are settled.'
                        : 'Still open: ' + status.blockers.join(', ') + '.'}
                    </span>
                  </div>
                  {stale && (
                    <p className="alert" role="status">
                      The message has changed since this review. Review it again to update the results.
                    </p>
                  )}
                  {review.notice && <p className="alert">{review.notice}</p>}
                  {review.warning && !result.items.some((i) => i.kind === 'deliverable' && i.status === 'confirmed') && (
                    <p className="alert">{review.warning}</p>
                  )}
                  <Conflicts conflicts={conflicts} disabled={Boolean(busy)} change={changeConflict} />
                  <dl className="summary">
                    {order.map((s) => (
                      <div key={s} className={s}>
                        <dt>{labels[s]}</dt>
                        <dd>{result.items.filter((i) => i.status === s).length}</dd>
                      </div>
                    ))}
                    <div className="total">
                      <dt>Total</dt>
                      <dd>{result.items.length}</dd>
                    </div>
                  </dl>
                  {Object.keys(answers).length > 0 && (
                    <p className="fine countNote">Counts include the answers recorded under Questions.</p>
                  )}
                  <Findings
                    items={review.items.filter((i) => {
                      const q = review.questions.find((q) => answers[q.id] && q.items.includes(i.id));
                      return !q;
                    })}
                    source={source}
                    update={updateItem}
                    remove={removeItem}
                  />
                  <button className="addButton" onClick={addItem}>
                    + Add a finding
                  </button>
                  <button
                    className="link viewDocs"
                    onClick={() => {
                      setReached(true);
                      jump('draftTitle');
                    }}
                  >
                    View documents
                  </button>
                </section>

                <section className="panel" aria-labelledby="questionsTitle">
                  <div className="panelHead">
                    <h2 id="questionsTitle">Questions for the client</h2>
                    <span className="count">{rows.length} open</span>
                  </div>
                  <Questions
                    key={id}
                    rows={rows}
                    questions={review.questions}
                    answers={answers}
                    votes={votes}
                    first={first}
                    disabled={Boolean(busy)}
                    editText={editQuestion}
                    remove={removeQuestion}
                    add={addQuestion}
                    answer={(qid, a) => {
                      if (first === qid) setFirst(null);
                      setAnswers((all) => ({ ...all, [qid]: a }));
                      recorded('Answer recorded and added to the brief.');
                    }}
                    reopen={(qid) => {
                      setAnswers(({ [qid]: _, ...rest }) => rest);
                      recorded('Question reopened.');
                    }}
                    vote={(row, value) => {
                      if (row.topic === 'conflict') return;
                      const key = voteKey({ id: row.id, topic: row.topic });
                      const { [key]: old, ...rest } = votes;
                      saveVotes(old === value ? rest : { ...rest, [key]: value });
                    }}
                    resetVotes={() => saveVotes({})}
                    pin={(rowId) => setFirst(first === rowId ? null : rowId)}
                    showConflict={(rowId) =>
                      document
                        .querySelectorAll('.conflict')
                        [+rowId.slice(9)]?.scrollIntoView({ block: 'center', behavior: 'smooth' })
                    }
                  />
                </section>

                <section className="panel deliver" aria-labelledby="draftTitle">
                  <div className="panelHead">
                    <h2 id="draftTitle">Documents</h2>
                  </div>
                  <div className="tabs" role="group" aria-label="Choose a document">
                    {outputs.map((t) => (
                      <button
                        key={t}
                        aria-pressed={tab === t}
                        className={tab === t ? 'active' : ''}
                        onClick={() => {
                          setReached(true);
                          setTab(t);
                        }}
                      >
                        {outputNames[t]}
                      </button>
                    ))}
                  </div>
                  {drafts[tab] !== undefined && (
                    <div className="draftNote">
                      <span>You edited this text. Later findings and answers are not added to it.</span>
                      <button
                        className="link"
                        onClick={async () => {
                          if (
                            await ask({
                              title: 'Discard your edits?',
                              body: `The ${outputNames[tab].toLowerCase()} goes back to the generated text, including your latest findings and answers.`,
                              confirm: 'Use generated text',
                            })
                          )
                            setDrafts(({ [tab]: _, ...rest }) => rest);
                        }}
                      >
                        Use generated text
                      </button>
                    </div>
                  )}
                  <label className="srOnly" htmlFor="output">
                    {outputNames[tab]} text
                  </label>
                  <textarea
                    id="output"
                    className="outputText"
                    value={output}
                    onChange={(e) => setDrafts((all) => ({ ...all, [tab]: e.target.value }))}
                  />
                  {stale && <p className="alert">Review the changed message before copying.</p>}
                  {blankQuestion && (
                    <p role="alert" className="alert">
                      Fill in or remove blank client questions before sharing.
                    </p>
                  )}
                  {invalid.length > 0 ? (
                    <p role="alert" className="alert error">
                      {invalid.length === 1 ? 'One finding is' : `${invalid.length} findings are`} incomplete, so the
                      documents cannot be shared yet.{' '}
                      <button
                        className="link"
                        onClick={() =>
                          document
                            .querySelector('.item [aria-invalid=true], .item .bad')
                            ?.scrollIntoView({ block: 'center', behavior: 'smooth' })
                        }
                      >
                        Show me
                      </button>
                    </p>
                  ) : (
                    !output.trim() && <p className="alert">This document is empty. Add text or use the generated text.</p>
                  )}
                  <div className="deliverActions">
                    <button className="primary" disabled={!canShare} onClick={copy}>
                      Copy {outputNames[tab].toLowerCase()}
                    </button>
                    <button className="secondary" disabled={!canDownload} onClick={download}>
                      Download all as .txt
                    </button>
                    {tab === 'questions' && canShare && rows.length > 0 && (
                      <>
                        <a
                          className="secondary"
                          href={`mailto:?subject=${encodeURIComponent('A few questions about your project')}&body=${encodeURIComponent(output)}`}
                        >
                          Open in email
                        </a>
                        <a
                          className="secondary"
                          target="_blank"
                          rel="noopener noreferrer"
                          href={`https://wa.me/?text=${encodeURIComponent(output)}`}
                        >
                          Open in WhatsApp
                        </a>
                      </>
                    )}
                  </div>
                </section>
              </>
            )}
          </div>
        </div>
      </main>

      <footer className="shell footer">
        <span>Built by PowerRangersSPD for CodeWarriors India 2026.</span>
        <span>Check every document before you send it.</span>
      </footer>

      <div className="toastArea" role="status">
        {toast && (
          <div className="toast">
            {toast.text}
            {toast.rebuild && (
              <button
                onClick={() => {
                  setDrafts({});
                  setToast({ text: 'All documents rebuilt from the review.' });
                }}
              >
                Replace my edits
              </button>
            )}
            {toast.undo && (
              <button
                onClick={() => {
                  setReview(toast.undo!);
                  setToast(null);
                }}
              >
                Undo
              </button>
            )}
          </div>
        )}
      </div>
      {dialog}
    </div>
  );
}
