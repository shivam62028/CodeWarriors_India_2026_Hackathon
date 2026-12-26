'use client';

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  hasValidEvidence,
  makeBrief,
  makeChecklist,
  type Item,
  type Review,
  type Status,
} from '../lib/review';

import Library from './drafts';
import { prepare, project, ranked, type Conflict, type Draft } from '../lib/workflow';

const example =
  'Build a bakery website. Add a Menu page. Include payments. Do not add payments. Launch on 5 January. Launch on 2 January. We will provide the photos.';
const sample =
  'Build a modern website quickly for my bakery. Add a Menu page and a Contact page. We will supply the photos.';
const labels: Record<Status, string> = { confirmed: 'Confirmed', unclear: 'Unclear', missing: 'Missing' };
const hints: Record<Status, string> = {
  confirmed: 'Stated in the request',
  unclear: 'Stated, but needs detail',
  missing: 'Not addressed in the request',
};
const order: Status[] = ['confirmed', 'unclear', 'missing'];
type Output = 'brief' | 'checklist' | 'questions';
const outputNames: Record<Output, string> = {
  brief: 'Project brief',
  checklist: 'Checklist',
  questions: 'Client questions',
};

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
    else {
      const title = [...confirmed.map((c) => `Confirmed: ${c}`), ...unclear.map((c) => `Unclear: ${c}`)].join(
        '\n',
      );
      nodes.push(
        <mark
          key={start}
          className={`mark${confirmed.length ? ' confirmed' : ''}${unclear.length ? ' unclear' : ''}`}
          title={title}
        >
          {piece}
        </mark>,
      );
    }
    start = i;
  }
  return nodes;
}

export default function Home() {
  const [text, setText] = useState('');
  const [source, setSource] = useState('');
  const [review, setReview] = useState<Review | null>(null);
  const [busy, setBusy] = useState(false);
  const [aiEnabled, setAiEnabled] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [tab, setTab] = useState<Output>('brief');
  const [drafts, setDrafts] = useState<Partial<Record<Output, string>>>({});
  const reviewHeading = useRef<HTMLHeadingElement>(null);
  const [conflicts, setConflicts] = useState<Conflict[]>([]);
  const [id, setId] = useState('');
  const [exporting, setExporting] = useState(false);
  const [first, setFirst] = useState<number | null>(null);
  const rows = useMemo(() => (review ? ranked(review, conflicts, first) : []), [review, conflicts, first]);
  const result = review ? project(review, conflicts) : { items: [], record: '' };
  const brief = review
    ? makeBrief(
        result.items,
        rows.map((r) => r.text),
      ) + result.record
    : '';
  const checklist = review ? makeChecklist(result.items) : '';
  const questions =
    rows.length === 0
      ? 'No open questions remain.'
      : ['QUESTIONS FOR THE CLIENT', ...rows.map((q, i) => i + 1 + '. ' + q.text)].join('\n');
  const emptyQuestions = rows.some((r) => !r.text.trim());
  const blankDocument = [
    drafts.brief ?? brief,
    drafts.checklist ?? checklist,
    drafts.questions ?? questions,
  ].some((v) => !v.trim());
  const output = drafts[tab] ?? { brief, checklist, questions }[tab];
  function jump(to: string) {
    setExporting(to === 'draftTitle');
    document.getElementById(to)?.scrollIntoView({ block: 'start' });
  }
  function changeConflict(n: number, patch: Partial<Conflict>) {
    if (patch.applied !== undefined && Object.values(drafts).some((x) => x !== undefined)) {
      if (
        !confirm(
          'Rebuild all outputs from this decision? This replaces manual output edits. Cancel to save or copy them first.',
        )
      )
        return;
      setDrafts({});
    }
    if (patch.applied && first === -n - 1) setFirst(null);
    setConflicts((current) => current.map((c, i) => (i === n ? { ...c, ...patch } : c)));
    setNotice('');
  }
  function restore(d: Draft) {
    setFirst(d.first ?? null);
    setId(d.id);
    setConflicts(d.conflicts);
    setSource(d.source);
    setText(d.source);
    setReview(d.review);
    setDrafts(d.drafts);
    setTab(d.tab);
    setNotice('Draft reopened.');
    setError('');
    setExporting(false);
  }
  useEffect(() => {
    if (source) {
      reviewHeading.current?.focus({ preventScroll: true });
      jump('reviewTitle');
    }
  }, [source]);
  useEffect(() => {
    fetch('/api/review', { cache: 'no-store' })
      .then((response) => response.json())
      .then((data) => setAiEnabled(data.aiAvailable === true))
      .catch(() => {});
  }, []);
  const updateItem = (id: string, patch: Partial<Item>) =>
    setReview((current) =>
      current
        ? { ...current, items: current.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) }
        : current,
    );
  const removeItem = (id: string) =>
    setReview((current) =>
      current ? { ...current, items: current.items.filter((i) => i.id !== id) } : current,
    );

  async function analyze(mode: 'rules' | 'ai' = 'rules') {
    if (busy) return;
    if (review && source === text.trim() && mode === review.method) {
      jump('reviewTitle');
      return;
    }
    if (
      review &&
      !confirm('Replace the current review and its edits? Save a draft first if you want to keep it.')
    )
      return;
    setError('');
    setNotice('');
    setBusy(true);
    const submitted = text.trim();
    try {
      const response = await fetch('/api/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(35000),
        body: JSON.stringify({ text: submitted, mode }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not review this request.');
      const ready = prepare(data);
      setFirst(null);
      setId(crypto.randomUUID());
      setExporting(false);
      setReview(ready.review);
      setConflicts(ready.conflicts);
      setSource(submitted);
      setDrafts({});
      setTab('brief');
    } catch (e) {
      setError(
        e instanceof DOMException && e.name === 'TimeoutError'
          ? 'Review timed out. Try the standard review again.'
          : 'Could not review this request. Check your connection and retry.',
      );
    } finally {
      setBusy(false);
    }
  }
  function reset() {
    if (!confirm('Clear this review? Saved drafts will remain available.')) return;
    setId('');
    setConflicts([]);
    setExporting(false);
    setText('');
    setSource('');
    setReview(null);
    setDrafts({});
    setError('');
    setNotice('');
    document.getElementById('request')?.focus();
  }
  function switchTab(next: Output) {
    setExporting(true);
    setTab(next);
    setNotice('');
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(output);
      setNotice('Copied to clipboard.');
    } catch {
      setNotice('Copy failed. Select the text and copy it manually.');
    }
  }
  function downloadReview() {
    if (!review || stale || invalid.length || busy) return;
    const sections = [drafts.brief ?? brief, drafts.checklist ?? checklist, drafts.questions ?? questions];
    const content = [
      'BRIEFREADY – PROJECT REVIEW',
      '',
      'ORIGINAL CLIENT REQUEST',
      source,
      '',
      ...sections.flatMap((section) => [section, '']),
    ].join('\n');
    const url = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'briefready-project-review.txt';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice('Review downloaded. Check it before sharing.');
  }
  function addItem() {
    setReview((current) =>
      current
        ? {
            ...current,
            items: [
              ...current.items,
              {
                id: `item-${Date.now()}`,
                category: 'New decision',
                status: 'missing',
                detail: 'To be confirmed.',
                quote: '',
                note: 'Added manually.',
                kind: 'decision',
              },
            ],
          }
        : current,
    );
  }
  const stale = Boolean(review && text.trim() !== source);
  const invalid = result.items.filter(
    (i) => !hasValidEvidence(source, i) || !i.detail.trim() || !i.category.trim(),
  );
  const counts = order.map((s) => ({ status: s, n: result.items.filter((i) => i.status === s).length }));
  const total = result.items.length;
  const canReview = !busy && text.trim().length >= 5 && text.length <= 5000 && /[a-zA-Z]/.test(text);

  return (
    <div className="page">
      <header className="topbar">
        <div className="shell topbarInner">
          <a className="brand" href="#top" aria-label="BriefReady home">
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

      <main className="shell" id="top">
        <section className="intro">
          <div>
            <h1>Project request review</h1>
            <p>
              Paste a client request to separate stated requirements from vague wording and open decisions.
              Check the original wording, record client decisions and share an editable brief.
            </p>
          </div>
          <ol className="steps" aria-label="Progress">
            <li className={review ? 'done' : 'current'} aria-current={review ? undefined : 'step'}>
              <span>1</span>Paste request
            </li>
            <li
              className={review ? (exporting ? 'done' : 'current') : ''}
              aria-current={review && !exporting ? 'step' : undefined}
            >
              <span>2</span>Verify findings
            </li>
            <li className={exporting ? 'current' : ''} aria-current={exporting ? 'step' : undefined}>
              <span>3</span>Copy or download
            </li>
          </ol>
        </section>

        <div className="workspace">
          <div className="requestColumn">
            <section className="panel inputPanel" aria-labelledby="requestTitle">
              <div className="panelHead">
                <h2 id="requestTitle">Client request</h2>
                <span className="count" aria-live="polite">
                  {text.length.toLocaleString()}/5,000
                </span>
              </div>
              <label className="srOnly" htmlFor="request">
                Client message
              </label>
              <textarea
                id="request"
                className="letter"
                disabled={busy}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Paste the email or chat message here, exactly as the client wrote it."
              />
              {text && !busy && !canReview && (
                <p className="alert">Enter an English project request of 5 to 5,000 characters.</p>
              )}
              <div className="inputActions">
                <button className="primary" disabled={!canReview} onClick={() => analyze('rules')}>
                  {busy ? 'Reviewing…' : 'Review request'}
                </button>
                {aiEnabled && (
                  <button className="secondary" disabled={!canReview} onClick={() => analyze('ai')}>
                    Review with AI suggestions
                  </button>
                )}
                {!text && (
                  <button className="link" onClick={() => setText(sample)}>
                    Try the bakery example
                  </button>
                )}
                {!text && (
                  <button className="link" onClick={() => setText(example)}>
                    Try conflicting instructions
                  </button>
                )}
              </div>
              {aiEnabled && (
                <p className="fine">
                  AI suggestions take a few seconds and are always marked Unclear until you check them.
                </p>
              )}
              {error && (
                <p role="alert" className="alert error">
                  {error}
                </p>
              )}
              <p className="privacy">
                Remove passwords and personal details before pasting. The standard review uses built-in rules
                {aiEnabled ? '; AI review sends your text to Google Gemini' : ''}. Use Save draft to keep a
                local copy.
              </p>
            </section>

            {review && (
              <nav className="jump">
                <button className="link" onClick={() => jump('requestTitle')}>
                  Request
                </button>
                <button className="link" onClick={() => jump('reviewTitle')}>
                  Findings
                </button>
                <button
                  className="link"
                  onClick={() => {
                    switchTab('questions');
                    jump('draftTitle');
                  }}
                >
                  Questions ({rows.length})
                </button>
                <button
                  className="link"
                  onClick={() => {
                    switchTab('brief');
                    jump('draftTitle');
                  }}
                >
                  View brief
                </button>
              </nav>
            )}
            <Library
              busy={busy || stale}
              snapshot={review ? { id, source, review, drafts, tab, conflicts, first } : null}
              open={restore}
            />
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
                    Cited as confirmed
                  </li>
                  <li>
                    <span className="swatch unclear" aria-hidden="true" />
                    Cited as unclear
                  </li>
                </ul>
              </section>
            )}
          </div>

          <div className="resultsColumn">
            <section className="panel reviewPanel" aria-labelledby="reviewTitle">
              <div className="panelHead">
                <h2 id="reviewTitle" tabIndex={-1} ref={reviewHeading}>
                  Findings
                </h2>
                {review && (
                  <button className="secondary small" disabled={busy} onClick={reset}>
                    New review
                  </button>
                )}
              </div>

              {!review ? (
                <div className="empty">
                  <p className="emptyLead">
                    No request reviewed yet. Each point found in the request is classified as follows.
                  </p>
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
                    Only confirmed work becomes a checklist task. Everything else is marked{' '}
                    <em>To be confirmed</em> and becomes a question for the client.
                  </p>
                </div>
              ) : (
                <>
                  {conflicts.map((c, n) => (
                    <section key={n} className="conflict">
                      <h3>
                        {c.title} <small>{c.applied ? 'Decision recorded' : 'Needs a client answer'}</small>
                      </h3>
                      <div className="options">
                        {c.options.map((o) => (
                          <label key={o.id}>
                            <input
                              type="radio"
                              name={'decision' + n}
                              checked={c.choice === o.id}
                              disabled={c.applied || stale}
                              onChange={() => changeConflict(n, { choice: o.id })}
                            />
                            {c.title === 'Project type' && (
                              <strong>
                                {o.category}
                                <br />
                              </strong>
                            )}
                            “{o.quote}”
                          </label>
                        ))}
                      </div>
                      <label>
                        Client’s answer
                        <textarea
                          rows={2}
                          disabled={c.applied || stale}
                          value={c.answer}
                          onChange={(e) => changeConflict(n, { answer: e.target.value })}
                          placeholder="Record what the client confirmed"
                        />
                      </label>
                      <button
                        className="secondary"
                        disabled={stale || busy || !c.choice || !c.answer.trim()}
                        onClick={() => changeConflict(n, { applied: !c.applied })}
                      >
                        {c.applied ? 'Reopen decision' : 'Apply decision'}
                      </button>
                    </section>
                  ))}
                  <dl className="summary" aria-label={`${total} findings`}>
                    {counts.map((c) => (
                      <div key={c.status} className={c.status}>
                        <dt>{labels[c.status]}</dt>
                        <dd>{c.n}</dd>
                      </div>
                    ))}
                    <div className="total">
                      <dt>Total</dt>
                      <dd>{total}</dd>
                    </div>
                  </dl>
                  {review.notice && (
                    <p role="status" className="alert">
                      {review.notice}
                    </p>
                  )}
                  {stale && (
                    <p className="alert">
                      The request has changed since this review. Review it again to update the results.
                    </p>
                  )}
                  {review.warning &&
                    !result.items.some((i) => i.kind === 'deliverable' && i.status === 'confirmed') && (
                      <p className="alert">{review.warning}</p>
                    )}
                  {invalid.length > 0 && (
                    <p role="alert" className="alert error">
                      Check {invalid.length} incomplete findings. Fill in the category and detail, then use an
                      exact quote or mark the finding Missing.
                    </p>
                  )}
                  {order.map((status) => {
                    const group = review.items.filter((item) => item.status === status);
                    if (group.length === 0) return null;
                    return (
                      <section className={`group ${status}`} aria-label={labels[status]} key={status}>
                        <h3>
                          <span className={`tag ${status}`}>{labels[status]}</span>
                          <span className="groupHint">{hints[status]}</span>
                        </h3>
                        <ul className="items">
                          {group.map((item) => (
                            <li className={`item ${item.status}`} key={item.id}>
                              <div className="itemTop">
                                <input
                                  aria-label="Category"
                                  aria-invalid={!item.category.trim()}
                                  className="categoryInput"
                                  value={item.category}
                                  onChange={(e) => updateItem(item.id, { category: e.target.value })}
                                />
                                <select
                                  aria-label={`Status for ${item.category}`}
                                  value={item.status}
                                  onChange={(e) =>
                                    updateItem(item.id, {
                                      status: e.target.value as Status,
                                      quote: e.target.value === 'missing' ? '' : item.quote,
                                    })
                                  }
                                >
                                  <option value="confirmed">Confirmed</option>
                                  <option value="unclear">Unclear</option>
                                  <option value="missing">Missing</option>
                                </select>
                                <button
                                  className="remove"
                                  aria-label={`Remove ${item.category}`}
                                  onClick={() => removeItem(item.id)}
                                >
                                  ×
                                </button>
                              </div>
                              <textarea
                                aria-label={`${item.category} detail`}
                                aria-invalid={!item.detail.trim()}
                                className="detailInput"
                                rows={2}
                                value={item.detail}
                                onChange={(e) => updateItem(item.id, { detail: e.target.value })}
                              />
                              {item.status !== 'missing' ? (
                                <div className="evidence">
                                  <label htmlFor={`quote-${item.id}`}>Quote</label>
                                  <input
                                    id={`quote-${item.id}`}
                                    className={hasValidEvidence(source, item) ? '' : 'bad'}
                                    value={item.quote}
                                    placeholder="Exact words from the request"
                                    onChange={(e) => updateItem(item.id, { quote: e.target.value })}
                                  />
                                </div>
                              ) : null}
                              {item.note && <p className="note">{item.note}</p>}
                            </li>
                          ))}
                        </ul>
                      </section>
                    );
                  })}
                  <button className="link" onClick={() => jump('draftTitle')}>
                    View documents ↓
                  </button>{' '}
                  ·{' '}
                  <button className="addButton" onClick={addItem}>
                    + Add a decision
                  </button>
                </>
              )}
            </section>

            {review && (
              <section className="panel deliver" aria-labelledby="draftTitle">
                <div className="panelHead">
                  <h2 id="draftTitle">Draft documents</h2>
                </div>
                <div className="tabs" role="group" aria-label="Output type">
                  {(['brief', 'checklist', 'questions'] as const).map((t) => (
                    <button
                      key={t}
                      aria-pressed={tab === t}
                      className={tab === t ? 'active' : ''}
                      onClick={() => switchTab(t)}
                    >
                      {outputNames[t]}
                    </button>
                  ))}
                </div>
                {emptyQuestions && (
                  <p role="alert" className="alert">
                    Fill in or remove blank client questions before sharing.
                  </p>
                )}
                {tab === 'questions' && (
                  <ol className="questionEditor">
                    {rows.map(({ text: q, index: n, priority, decision }, position) => (
                      <li key={n}>
                        <div className="why">
                          <strong>
                            {['Resolve first', 'Scope or timing', 'Planning', 'Refinement'][priority]}
                          </strong>{' '}
                          · {decision}
                        </div>
                        <button
                          className="link"
                          aria-pressed={first === n}
                          onClick={() => {
                            if (drafts.questions !== undefined || drafts.brief !== undefined) {
                              if (
                                !confirm(
                                  'Rebuild the brief and questions in this order? This replaces manual edits to those two outputs.',
                                )
                              )
                                return;
                              setDrafts({ checklist: drafts.checklist });
                            }
                            setFirst(first === n ? null : n);
                          }}
                        >
                          {first === n ? 'Undo priority' : 'Ask first'}
                        </button>
                        {n < 0 ? (
                          <div>
                            <textarea
                              rows={2}
                              aria-label={'Question ' + (position + 1)}
                              value={q}
                              onChange={(e) => changeConflict(-n - 1, { question: e.target.value })}
                            />{' '}
                            <button className="link" onClick={() => jump('reviewTitle')}>
                              Review conflict
                            </button>
                          </div>
                        ) : (
                          <>
                            <textarea
                              rows={2}
                              aria-label={'Question ' + (position + 1)}
                              value={q}
                              onChange={(e) =>
                                setReview({
                                  ...review,
                                  questions: review.questions.map((x, i) => (i === n ? e.target.value : x)),
                                })
                              }
                            />
                            <button
                              className="remove"
                              aria-label={'Remove question ' + (position + 1)}
                              onClick={() => {
                                setFirst(
                                  first === n ? null : first !== null && first > n ? first - 1 : first,
                                );
                                setReview({
                                  ...review,
                                  questions: review.questions.filter((_, i) => i !== n),
                                });
                              }}
                            >
                              ×
                            </button>
                          </>
                        )}
                      </li>
                    ))}
                    <li className="addRow">
                      <button
                        className="addButton"
                        onClick={() =>
                          setReview((current) =>
                            current
                              ? { ...current, questions: [...current.questions, 'New question?'] }
                              : current,
                          )
                        }
                      >
                        + Add question
                      </button>
                    </li>
                  </ol>
                )}
                {drafts[tab] !== undefined && (
                  <div className="draftNote">
                    <span>
                      You edited this text by hand, so changes to the review above no longer reach it.
                    </span>
                    <button
                      className="link"
                      onClick={() => setDrafts((current) => ({ ...current, [tab]: undefined }))}
                    >
                      Use generated text
                    </button>
                  </div>
                )}
                <label className="srOnly" htmlFor="output">
                  Edit the selected output
                </label>
                <textarea
                  id="output"
                  onFocus={() => setExporting(true)}
                  className="outputText"
                  value={output}
                  onChange={(e) => setDrafts((current) => ({ ...current, [tab]: e.target.value }))}
                />
                {blankDocument && (
                  <p className="alert">
                    One document is blank. Restore its generated text or fill it in before downloading all
                    three.
                  </p>
                )}
                <div className="deliverActions">
                  <span role="status" className="statusText">
                    {stale
                      ? 'Review the changed request before copying.'
                      : invalid.length
                        ? 'Complete the findings before copying.'
                        : notice}
                  </span>
                  <div className="shareActions">
                    <button
                      className="secondary"
                      disabled={busy || stale || invalid.length > 0 || emptyQuestions || blankDocument}
                      onClick={downloadReview}
                    >
                      Download all as .txt
                    </button>
                    <button
                      className="primary"
                      disabled={
                        busy ||
                        stale ||
                        invalid.length > 0 ||
                        (emptyQuestions && tab !== 'checklist') ||
                        !output.trim()
                      }
                      onClick={copy}
                    >
                      Copy {outputNames[tab].toLowerCase()}
                    </button>
                  </div>
                </div>
              </section>
            )}
          </div>
        </div>
      </main>

      <footer className="shell footer">
        <span>BriefReady, built by PowerRangersSPD for CodeWarriors 2026.</span>
        <span>Review every draft before sending it to a client.</span>
      </footer>
    </div>
  );
}
