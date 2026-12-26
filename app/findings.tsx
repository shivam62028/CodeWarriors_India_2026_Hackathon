'use client';
import { hasValidEvidence, type Item, type Status } from '../lib/review';

export const labels: Record<Status, string> = { confirmed: 'Confirmed', unclear: 'Unclear', missing: 'Missing' };
export const hints: Record<Status, string> = {
  confirmed: 'Stated in the request',
  unclear: 'Stated, but needs detail',
  missing: 'Not addressed in the request',
};
export const order: Status[] = ['confirmed', 'unclear', 'missing'];

export default function Findings({
  items,
  source,
  update,
  remove,
}: {
  items: Item[];
  source: string;
  update: (id: string, patch: Partial<Item>) => void;
  remove: (item: Item) => void;
}) {
  return order.map((status) => {
    const group = items.filter((i) => i.status === status);
    if (!group.length) return null;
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
                  maxLength={80}
                  value={item.category}
                  onChange={(e) => update(item.id, { category: e.target.value })}
                />
                <select
                  aria-label={`Status for ${item.category}`}
                  value={item.status}
                  onChange={(e) =>
                    update(item.id, {
                      status: e.target.value as Status,
                      quote: e.target.value === 'missing' ? '' : item.quote,
                    })
                  }
                >
                  {order.map((s) => (
                    <option key={s} value={s}>
                      {labels[s]}
                    </option>
                  ))}
                </select>
                <button className="remove" aria-label={`Remove ${item.category}`} onClick={() => remove(item)}>
                  ×
                </button>
              </div>
              <textarea
                aria-label={`${item.category} detail`}
                aria-invalid={!item.detail.trim()}
                className="detailInput"
                rows={1}
                maxLength={500}
                value={item.detail}
                onChange={(e) => update(item.id, { detail: e.target.value })}
              />
              {item.status !== 'missing' && (
                <div className="evidence">
                  <label htmlFor={`quote-${item.id}`}>Quote</label>
                  <textarea
                    id={`quote-${item.id}`}
                    rows={1}
                    className={hasValidEvidence(source, item) ? '' : 'bad'}
                    value={item.quote}
                    placeholder="Exact words from the request"
                    onChange={(e) => update(item.id, { quote: e.target.value })}
                  />
                </div>
              )}
              {!hasValidEvidence(source, item) ? (
                <p className="note problem">
                  {item.quote
                    ? 'These words are not in the original request. Copy the exact wording.'
                    : 'Add the client’s exact words. If the client told you separately, record it under Questions instead.'}
                </p>
              ) : (
                item.note && <p className="note">{item.note}</p>
              )}
            </li>
          ))}
        </ul>
      </section>
    );
  });
}
