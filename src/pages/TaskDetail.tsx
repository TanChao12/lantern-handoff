import { useState } from 'react';
import { SNAPSHOT_FIELDS, diffFields, newRevision, type TaskState } from '../domain/revisionGraph';
import type { Revision, Snapshot } from '../domain/schema';
import { Notice, PriorityChip, StatusChip, fmtTime, priorityLabel, shortId, statusLabel } from '../components/ui';
import { lastAlias } from './TaskForm';

const FIELD_LABEL: Record<keyof Snapshot, string> = { title: 'Title', status: 'Status', priority: 'Priority', description: 'Notes', location: 'Location', operator: 'Operator', shift: 'Shift' };
const show = (k: keyof Snapshot, s: Snapshot) => (k === 'status' ? statusLabel(s.status) : k === 'priority' ? priorityLabel(s.priority) : s[k] || '—');

export function TaskDetail({ state, onEdit, onShare, onResolve }: {
  state: TaskState;
  onEdit: () => void;
  onShare: (r: Revision) => void;
  onResolve: () => void;
}) {
  const head = state.current ?? state.tips[0];
  const s = head.snapshot;
  return (
    <section className="panel" aria-labelledby="task-h">
      <p className="eyebrow">Task {shortId(state.taskId)}</p>
      <h2 id="task-h">{s.title}</h2>
      <p className="chips"><StatusChip status={s.status} /> <PriorityChip priority={s.priority} /></p>
      {state.conflict ? (
        <Notice tone="warn" title={`Conflict: ${state.tips.length} parallel versions`}>
          Two crews edited this task without seeing each other’s change. Both are kept. <button className="btn btn-link" onClick={onResolve}>Review conflict</button>
        </Notice>
      ) : null}
      {state.incomplete ? (
        <Notice tone="info" title="History incomplete">
          {state.missingParents.length} earlier revision(s) are referenced but not on this device ({state.missingParents.map(shortId).join(', ')}). Ask for the earlier card if it matters.
        </Notice>
      ) : null}
      {s.description ? <p className="notes">{s.description}</p> : null}
      <dl className="meta">
        {s.location ? <><dt>Location</dt><dd>{s.location}</dd></> : null}
        <dt>Operator</dt><dd>{s.operator}{s.shift ? ` · ${s.shift}` : ''}</dd>
        <dt>Latest</dt><dd>{fmtTime(head.createdAt)} · revision {shortId(head.revisionId)}</dd>
      </dl>
      <div className="actions">
        {state.conflict ? (
          <button className="btn btn-primary" onClick={onResolve}>Review conflict</button>
        ) : (
          <>
            <button className="btn btn-primary" onClick={() => onShare(head)}>Share as QR</button>
            <button className="btn" onClick={onEdit}>Update task</button>
          </>
        )}
      </div>
      <h3>Revision history ({state.revisions.length})</h3>
      <ol className="history">
        {[...state.revisions].reverse().map((r) => (
          <li key={r.revisionId} className={state.tips.some((t) => t.revisionId === r.revisionId) ? 'tip' : ''}>
            <div>
              <strong>{statusLabel(r.snapshot.status)}</strong> · {r.snapshot.title} <span className="muted">by {r.author}</span>
            </div>
            <div className="muted small">
              {fmtTime(r.createdAt)} · rev {shortId(r.revisionId)}
              {r.parentIds.length ? ` · from ${r.parentIds.map(shortId).join(' + ')}` : ' · first version'}
              {r.parentIds.length === 2 ? ' · merge' : ''}
              {state.tips.some((t) => t.revisionId === r.revisionId) ? ' · current tip' : ''}
            </div>
            <button className="btn btn-small" onClick={() => onShare(r)}>QR</button>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function Resolve({ state, onSave, onCancel }: { state: TaskState; onSave: (r: Revision) => Promise<string | null>; onCancel: () => void }) {
  const [a, b] = state.tips;
  const diffs = diffFields(a.snapshot, b.snapshot);
  const [pick, setPick] = useState<Record<keyof Snapshot, 'a' | 'b'>>(() => Object.fromEntries(SNAPSHOT_FIELDS.map((f) => [f, 'a'])) as Record<keyof Snapshot, 'a' | 'b'>);
  const [alias, setAlias] = useState(lastAlias());
  const [err, setErr] = useState<string | null>(null);
  const merged = Object.fromEntries(SNAPSHOT_FIELDS.map((f) => [f, (pick[f] === 'a' ? a : b).snapshot[f]])) as Snapshot;
  const all = (side: 'a' | 'b') => setPick(Object.fromEntries(SNAPSHOT_FIELDS.map((f) => [f, side])) as Record<keyof Snapshot, 'a' | 'b'>);

  const save = async () => {
    const author = alias.trim();
    if (!author || author.length > 32) return setErr('Enter your operator alias (1–32 characters) to sign the resolution.');
    localStorage.setItem('lantern.alias', author);
    const r = newRevision({ taskId: state.taskId, parentIds: [a.revisionId, b.revisionId], snapshot: merged, author });
    const e = await onSave(r);
    if (e) setErr(e);
  };
  const col = (r: Revision, side: 'a' | 'b') => (
    <div className="side">
      <p className="eyebrow">Version {side.toUpperCase()} · rev {shortId(r.revisionId)}</p>
      <p className="muted small">by {r.author} · {fmtTime(r.createdAt)}</p>
    </div>
  );
  return (
    <section className="panel" aria-labelledby="res-h">
      <h2 id="res-h">Review conflict</h2>
      <p className="muted">Both versions are kept in history. Choose the value to keep for each field; saving records a new revision that joins the two.</p>
      {state.tips.length > 2 ? <Notice tone="info" title={`${state.tips.length} versions in parallel`}>Resolving two at a time. The others stay flagged until resolved.</Notice> : null}
      <div className="compare-head">{col(a, 'a')}{col(b, 'b')}</div>
      <div className="actions"><button className="btn btn-small" onClick={() => all('a')}>Keep all of A</button><button className="btn btn-small" onClick={() => all('b')}>Keep all of B</button></div>
      <table className="compare">
        <caption className="sr-only">Field comparison between version A and version B</caption>
        <thead><tr><th scope="col">Field</th><th scope="col">Version A</th><th scope="col">Version B</th></tr></thead>
        <tbody>
          {SNAPSHOT_FIELDS.map((f) => {
            const differs = diffs.includes(f);
            return (
              <tr key={f} className={differs ? 'differs' : ''}>
                <th scope="row">{FIELD_LABEL[f]}{differs ? <span className="tag">differs</span> : null}</th>
                {(['a', 'b'] as const).map((side) => (
                  <td key={side}>
                    {differs ? (
                      <label className="pick">
                        <input type="radio" name={`pick-${f}`} checked={pick[f] === side} onChange={() => setPick((p) => ({ ...p, [f]: side }))} />
                        <span>{show(f, (side === 'a' ? a : b).snapshot)}</span>
                      </label>
                    ) : (
                      <span>{show(f, (side === 'a' ? a : b).snapshot)}</span>
                    )}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="field">
        <label htmlFor="res-alias">Resolved by (operator alias)</label>
        <input id="res-alias" value={alias} maxLength={32} onChange={(e) => setAlias(e.target.value)} />
      </div>
      {err ? <Notice tone="error" title="Not saved">{err}</Notice> : null}
      <div className="actions">
        <button className="btn btn-primary" onClick={save}>Save resolution</button>
        <button className="btn" onClick={onCancel}>Cancel</button>
      </div>
    </section>
  );
}
