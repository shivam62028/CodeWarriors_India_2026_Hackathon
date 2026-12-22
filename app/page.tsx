'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { hasValidEvidence, makeBrief, makeChecklist, type Item, type Review, type Status } from '../lib/review';

const sample = 'Build a modern website quickly for my bakery. Add a Menu page and a Contact page. We will supply the photos.';
const labels: Record<Status, string> = { confirmed: 'Confirmed', unclear: 'Unclear', missing: 'Missing' };

export default function Home() {
  const [text, setText] = useState('');
  const [source, setSource] = useState('');
  const [review, setReview] = useState<Review | null>(null);
  const [busy, setBusy] = useState(false);
  const [aiEnabled, setAiEnabled] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  type Output = 'brief' | 'checklist' | 'questions';
  const [tab, setTab] = useState<Output>('brief');
  const [drafts, setDrafts] = useState<Partial<Record<Output, string>>>({});
  const reviewHeading = useRef<HTMLHeadingElement>(null);
  const brief = useMemo(() => review ? makeBrief(review.items, review.questions) : '', [review]);
  const checklist = useMemo(() => review ? makeChecklist(review.items) : '', [review]);
  const questions = useMemo(() => review ? ['QUESTIONS FOR THE CLIENT', ...(review.questions.length ? review.questions.map((q, n) => `${n + 1}. ${q}`) : ['No follow-up questions suggested. Add any you want to ask.'])].join('\n') : '', [review]);
  const output = drafts[tab] ?? (tab === 'brief' ? brief : tab === 'checklist' ? checklist : questions);
  useEffect(() => {
    if (source) reviewHeading.current?.focus({ preventScroll: true });
  }, [source]);
  useEffect(() => {
    fetch('/api/review', { cache: 'no-store' }).then(response => response.json()).then(data => setAiEnabled(data.aiAvailable === true)).catch(() => {});
  }, []);
  const updateItem = (id: string, patch: Partial<Item>) => setReview(current => current ? { ...current, items: current.items.map(i => i.id === id ? { ...i, ...patch } : i) } : current);
  const removeItem = (id: string) => setReview(current => current ? { ...current, items: current.items.filter(i => i.id !== id) } : current);

  async function analyze(mode: 'rules' | 'ai' = 'rules') {
    setError(''); setNotice(''); setBusy(true);
    const submitted = text.trim();
    try {
      const response = await fetch('/api/review', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: submitted, mode }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not review this request.');
      setReview(data); setSource(submitted); setDrafts({}); setTab('brief');
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not review this request.'); }
    finally { setBusy(false); }
  }
  function reset() {
    setText(''); setSource(''); setReview(null); setDrafts({}); setError(''); setNotice('');
    document.getElementById('request')?.focus();
  }
  function switchTab(next: Output) { setTab(next); setNotice(''); }
  async function copy() { try { await navigator.clipboard.writeText(output); setNotice('Copied to clipboard.'); } catch { setNotice('Copy failed. Select the text and copy it manually.'); } }
  function downloadReview() {
    if (!review || stale || invalid.length || busy) return;
    const sections = [drafts.brief ?? brief, drafts.checklist ?? checklist, drafts.questions ?? questions];
    const content = ['BRIEFREADY · PROJECT REVIEW', '', 'ORIGINAL CLIENT REQUEST', source, '', ...sections.flatMap(section => [section, ''])].join('\n');
    const url = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url; link.download = 'briefready-project-review.txt'; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice('Review downloaded. Check it before sharing.');
  }
  function addItem() { setReview(current => current ? { ...current, items: [...current.items, { id: `item-${Date.now()}`, category: 'New decision', status: 'missing', detail: 'To be confirmed.', quote: '', note: 'Added manually.', kind: 'deliverable' }] } : current); }
  const stale = Boolean(review && text.trim() !== source);
  const invalid = review?.items.filter(i => !hasValidEvidence(source, i)) ?? [];

  return <main className="shell">
    <header className="topbar"><a className="brand" href="#top"><span className="brandMark">B<span>.</span></span><span>BriefReady</span></a></header>
    <section className="hero" id="top"><h1>Review a client request</h1><p>Paste a project message to get a draft brief, a checklist, and questions you can send back.</p><p className="heroSteps">01 Paste the request <span>→</span> 02 Check the evidence <span>→</span> 03 Edit and share</p></section>
    <div className="workspace">
      <div className="requestColumn"><section className="panel inputPanel"><div className="sectionHead"><div><h2>Client request</h2></div><span className="micro">{text.length} / 5,000</span></div><label htmlFor="request">Client message</label><textarea id="request" maxLength={5000} value={text} onChange={e => setText(e.target.value)} placeholder="e.g. We need a modern website for our bakery, and we'd like it done quickly..."/><div className="inputActions"><button className="textButton" onClick={() => setText(sample)}>Load bakery example</button><button className="primary" disabled={busy || text.trim().length < 5} onClick={() => analyze('rules')}>{busy ? 'Reviewing…' : 'Review request'} <span>→</span></button></div>{aiEnabled && <div className="aiAction"><button className="textButton" disabled={busy || text.trim().length < 5} onClick={() => analyze('ai')}>Review with AI suggestions</button><span>Optional · may take a few seconds</span></div>}{error && <p role="alert" className="error">{error}</p>}<p className="privacy">Remove secrets and personal details before pasting. Standard review uses our rules. {aiEnabled && 'If you choose AI, your text is sent to Google Gemini. '}We do not save requests in the app.</p></section></div>
      <div className="resultsColumn">{review && <section className="panel deliver"><div className="sectionHead"><div><h2>Draft outputs</h2></div><span className="micro">{review.items.filter(i => i.status === 'confirmed').length} confirmed · {review.items.filter(i => i.status !== 'confirmed').length} to check</span></div><div className="tabs" role="group" aria-label="Output type">{(['brief','checklist','questions'] as const).map(t => <button key={t} aria-pressed={tab === t} className={tab === t ? 'active' : ''} onClick={() => switchTab(t)}>{t === 'brief' ? 'Project brief' : t === 'checklist' ? 'Deliverables checklist' : 'Client questions'}</button>)}</div>{tab === 'questions' && <div className="questionEditor">{review.questions.map((q,n)=><div key={n}><span>{String(n+1).padStart(2,'0')}</span><input aria-label={`Question ${n+1}`} value={q} onChange={e => setReview(current => current ? {...current,questions:current.questions.map((x,i)=>i===n?e.target.value:x)}:current)}/><button aria-label={`Remove question ${n+1}`} onClick={()=>setReview(current=>current?{...current,questions:current.questions.filter((_,i)=>i!==n)}:current)}>×</button></div>)}<button className="addButton" onClick={()=>setReview(current=>current?{...current,questions:[...current.questions,'New question?']}:current)}>＋ Add question</button></div>}{drafts[tab] !== undefined && <div className="draftNote"><span>This edited copy stays separate from changes to review cards.</span><button className="textButton" onClick={() => setDrafts(current => ({ ...current, [tab]: undefined }))}>Use generated text</button></div>}<label className="outputLabel" htmlFor="output">Edit the selected output</label><textarea id="output" className="outputText" value={output} onChange={e => setDrafts(current => ({ ...current, [tab]: e.target.value }))}/><div className="deliverActions"><span role="status">{stale ? "Review the changed request before copying." : invalid.length ? "Fix the source quotes in Request review before copying." : notice}</span><div className="shareActions"><button className="textButton" disabled={busy || stale || invalid.length > 0} onClick={downloadReview}>Download review</button><button className="primary" disabled={busy || stale || invalid.length > 0 || !output.trim()} onClick={copy}>Copy {tab === 'brief' ? 'brief' : tab === 'checklist' ? 'checklist' : 'questions'} <span>↗</span></button></div></div></section>}
        <section className="panel outputPanel"><div className="sectionHead"><div><h2 tabIndex={-1} ref={reviewHeading}>Request review</h2></div>{review && <button className="textButton" disabled={busy} onClick={reset}>Start over</button>}</div>{!review ? <div className="empty"><h3>See what the client actually asked for</h3><p>A review keeps the original message alongside its requirements and open decisions.</p><ul><li><b>Confirmed</b> Stated in the message</li><li><b>Unclear</b> Needs clarification</li><li><b>Missing</b> A decision still to make</li></ul></div> : <>{review.notice && <p role="status" className="warning">{review.notice}</p>}<details className="source" open><summary>Original request</summary><blockquote>{source}</blockquote></details>{text.trim() !== source && <p className="warning">The input changed. Review it again to update these results.</p>}<p className="legend"><span className="status confirmed">Confirmed</span> in the request <span className="status unclear">Unclear</span> needs detail <span className="status missing">Missing</span> ask client</p>{review.warning && <p className="warning">{review.warning}</p>}{invalid.length > 0 && <p role="alert" className="error">{invalid.length} item(s) have invalid evidence. Fix the quote or mark them Missing before copying.</p>}<div className="items">{(Object.keys(labels) as Status[]).map(status => {
          const group = review.items.filter(item => item.status === status);
          if (group.length === 0) return null;
          return <section className="reviewGroup" aria-label={labels[status]} key={status}>
            <h3>{labels[status]} <span>{group.length}</span></h3>
            {group.map(item => <article className="item" key={item.id}><div className="itemTop"><span className={`status ${item.status}`}>{labels[item.status]}</span><input aria-label="Category" className="categoryInput" value={item.category} onChange={e => updateItem(item.id, { category: e.target.value })}/><button className="remove" aria-label={`Remove ${item.category}`} onClick={() => removeItem(item.id)}>×</button></div><textarea aria-label={`${item.category} detail`} className="detailInput" rows={2} value={item.detail} onChange={e => updateItem(item.id, { detail: e.target.value })}/><div className="evidence"><label htmlFor={`quote-${item.id}`}>SOURCE QUOTE</label><input id={`quote-${item.id}`} value={item.quote} disabled={item.status === 'missing'} placeholder={item.status === 'missing' ? 'No quote — ask the client' : 'Exact words from request'} onChange={e => updateItem(item.id, { quote: e.target.value })}/></div><div className="itemBottom"><span>{item.note}</span><select aria-label={`Status for ${item.category}`} value={item.status} onChange={e => updateItem(item.id, { status: e.target.value as Status, quote: e.target.value === 'missing' ? '' : item.quote })}><option value="confirmed">Confirmed</option><option value="unclear">Unclear</option><option value="missing">Missing</option></select></div></article>)}
          </section>;
        })}</div><button className="addButton" onClick={addItem}>＋ Add a decision</button></>}</section></div>
    </div>
    <footer><span>BriefReady <b>·</b> CodeWarriors 2026</span></footer>
  </main>;
}
