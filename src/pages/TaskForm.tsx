import { useState, type FormEvent } from 'react';
import { PRIORITIES, STATUSES, SnapshotSchema, type Snapshot } from '../domain/schema';
import { priorityLabel, statusLabel } from '../components/ui';

const LIMITS: Record<keyof Snapshot, number> = { title: 80, description: 240, location: 60, operator: 32, shift: 40, priority: 0, status: 0 };
export const lastAlias = () => localStorage.getItem('lantern.alias') ?? '';

export function TaskForm({ initial, heading, submitLabel, onSubmit, onCancel }: {
  initial?: Snapshot;
  heading: string;
  submitLabel: string;
  onSubmit: (s: Snapshot) => Promise<string | null>;
  onCancel: () => void;
}) {
  const [v, setV] = useState<Snapshot>(
    initial ?? { title: '', description: '', location: '', priority: 'normal', status: 'open', operator: lastAlias(), shift: '' },
  );
  const [errors, setErrors] = useState<Partial<Record<keyof Snapshot, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof Snapshot>(k: K, val: Snapshot[K]) => setV((p) => ({ ...p, [k]: val }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = { ...v, title: v.title.trim(), operator: v.operator.trim(), location: v.location.trim(), shift: v.shift.trim(), description: v.description.trim() };
    const r = SnapshotSchema.safeParse(trimmed);
    if (!r.success) {
      const errs: Partial<Record<keyof Snapshot, string>> = {};
      for (const i of r.error.issues) errs[i.path[0] as keyof Snapshot] ??= i.message;
      setErrors(errs);
      setFormError('Fix the highlighted fields. Your input has been kept.');
      return;
    }
    setErrors({});
    setBusy(true);
    const err = await onSubmit(r.data);
    setBusy(false);
    if (err) setFormError(err);
    else localStorage.setItem('lantern.alias', r.data.operator);
  };

  const text = (k: 'title' | 'location' | 'operator' | 'shift', label: string, hint?: string) => (
    <div className="field">
      <label htmlFor={`f-${k}`}>{label}{k === 'title' || k === 'operator' ? ' (required)' : ''}</label>
      <input id={`f-${k}`} name={k} value={v[k]} maxLength={LIMITS[k]} onChange={(e) => set(k, e.target.value)}
        aria-invalid={!!errors[k]} aria-describedby={`h-${k}`} autoComplete="off" />
      <span id={`h-${k}`} className={errors[k] ? 'hint hint-error' : 'hint'}>{errors[k] ?? hint ?? ''} {v[k].length}/{LIMITS[k]}</span>
    </div>
  );

  return (
    <form className="panel form" onSubmit={submit} noValidate>
      <h2>{heading}</h2>
      {formError ? <div className="notice notice-error" role="alert">{formError}</div> : null}
      {text('title', 'Task title')}
      <div className="field">
        <label htmlFor="f-description">Handover notes</label>
        <textarea id="f-description" value={v.description} maxLength={240} rows={4} onChange={(e) => set('description', e.target.value)}
          aria-invalid={!!errors.description} aria-describedby="h-description" />
        <span id="h-description" className={errors.description ? 'hint hint-error' : 'hint'}>{errors.description ?? 'What is blocked and what the next person should do.'} {v.description.length}/240</span>
      </div>
      <div className="row2">
        {text('location', 'Location')}
        {text('shift', 'Shift label')}
      </div>
      <div className="row2">
        <div className="field">
          <label htmlFor="f-priority">Priority</label>
          <select id="f-priority" value={v.priority} onChange={(e) => set('priority', e.target.value as Snapshot['priority'])}>
            {PRIORITIES.map((p) => <option key={p} value={p}>{priorityLabel(p)}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="f-status">Status</label>
          <select id="f-status" value={v.status} onChange={(e) => set('status', e.target.value as Snapshot['status'])}>
            {STATUSES.map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}
          </select>
        </div>
      </div>
      {text('operator', 'Your operator alias', 'Use a non-identifying call sign. QR codes are readable by anyone.')}
      <div className="actions">
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : submitLabel}</button>
        <button type="button" className="btn" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
