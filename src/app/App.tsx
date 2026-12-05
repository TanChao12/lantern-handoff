import { useEffect, useMemo, useRef, useState } from 'react';
import { NightSky } from '../components/NightSky';
import { repo, useOfflineReadiness, useTasks } from './store';
import { displaySnapshot, newRevision, type TaskState } from '../domain/revisionGraph';
import { STATUSES, type Revision, type Snapshot, type Status } from '../domain/schema';
import { LanternMark, Notice, PriorityChip, StatusChip, download, fmtTime, statusLabel } from '../components/ui';
import { TaskForm } from '../pages/TaskForm';
import { Share } from '../pages/Share';
import { Receive } from '../pages/Receive';
import { Resolve, TaskDetail } from '../pages/TaskDetail';
import { Guide } from '../pages/Guide';

type View =
  | { name: 'home' }
  | { name: 'new' }
  | { name: 'task'; taskId: string }
  | { name: 'edit'; taskId: string }
  | { name: 'share'; revision: Revision }
  | { name: 'receive' }
  | { name: 'resolve'; taskId: string }
  | { name: 'guide' };

const SAMPLE: Snapshot = {
  title: 'DEMO: Restore power to Stage B lighting rig',
  description: 'Fictional sample. Generator 2 tripped at 18:40. Spare 32A cable is in container 4. Next: swap cable, then test before doors at 19:30.',
  location: 'Stage B, north wing',
  priority: 'high',
  status: 'blocked',
  operator: 'Crew-Amber',
  shift: 'Night',
};

export function App() {
  const { tasks, error, refresh } = useTasks();
  const ready = useOfflineReadiness();
  const [view, setView] = useState<View>({ name: 'home' });
  const [netNote, setNetNote] = useState<'offline' | 'online' | null>(null);
  const firstNet = useRef(true);
  // Theme follows the advisory connectivity flag: night when offline. Decorative only.
  useEffect(() => {
    document.documentElement.dataset.net = ready.online ? 'online' : 'offline';
    if (firstNet.current) {
      firstNet.current = false;
      if (!ready.online) setNetNote('offline');
      return;
    }
    setNetNote(ready.online ? 'online' : 'offline');
    if (ready.online) {
      const t = window.setTimeout(() => setNetNote(null), 6000);
      return () => window.clearTimeout(t);
    }
  }, [ready.online]);
  const go = (v: View) => {
    setView(v);
    window.scrollTo({ top: 0 });
    requestAnimationFrame(() => document.getElementById('main')?.focus());
  };
  const find = (id: string) => tasks?.find((t) => t.taskId === id) ?? null;

  const saveRevision = async (r: Revision): Promise<string | null> => {
    const res = await repo.saveLocal(r);
    if (res.kind !== 'created') return res.kind === 'duplicate' ? null : res.reason;
    await refresh();
    return null;
  };

  let body: JSX.Element;
  switch (view.name) {
    case 'new':
      body = <TaskForm heading="Create handover" submitLabel="Save task" onCancel={() => go({ name: 'home' })}
        onSubmit={async (s) => { const r = newRevision({ parentIds: [], snapshot: s }); const e = await saveRevision(r); if (!e) go({ name: 'share', revision: r }); return e; }} />;
      break;
    case 'edit': {
      const t = find(view.taskId);
      body = t?.current ? (
        <TaskForm heading="Update task" submitLabel="Save update" initial={t.current.snapshot} onCancel={() => go({ name: 'task', taskId: t.taskId })}
          onSubmit={async (s) => { const r = newRevision({ taskId: t.taskId, parentIds: [t.current!.revisionId], snapshot: s }); const e = await saveRevision(r); if (!e) go({ name: 'share', revision: r }); return e; }} />
      ) : <Missing onHome={() => go({ name: 'home' })} />;
      break;
    }
    case 'task': {
      const t = find(view.taskId);
      body = t ? <TaskDetail state={t} onEdit={() => go({ name: 'edit', taskId: t.taskId })} onShare={(r) => go({ name: 'share', revision: r })} onResolve={() => go({ name: 'resolve', taskId: t.taskId })} /> : <Missing onHome={() => go({ name: 'home' })} />;
      break;
    }
    case 'resolve': {
      const t = find(view.taskId);
      body = t && t.tips.length > 1 ? (
        <Resolve state={t} onCancel={() => go({ name: 'task', taskId: t.taskId })} onSave={async (r) => { const e = await saveRevision(r); if (!e) go({ name: 'task', taskId: t.taskId }); return e; }} />
      ) : t ? <TaskDetail state={t} onEdit={() => go({ name: 'edit', taskId: t.taskId })} onShare={(r) => go({ name: 'share', revision: r })} onResolve={() => go({ name: 'resolve', taskId: t.taskId })} /> : <Missing onHome={() => go({ name: 'home' })} />;
      break;
    }
    case 'share':
      body = <Share revision={view.revision} onDone={() => go({ name: 'task', taskId: view.revision.taskId })} />;
      break;
    case 'receive':
      body = <Receive onChanged={refresh} onOpenTask={(taskId) => go({ name: 'task', taskId })} />;
      break;
    case 'guide':
      body = <Guide onClose={() => go({ name: 'home' })} />;
      break;
    default:
      body = <Dashboard tasks={tasks} onOpen={(taskId) => go({ name: 'task', taskId })} onNew={() => go({ name: 'new' })} onReceive={() => go({ name: 'receive' })}
        onSample={async () => { const r = newRevision({ parentIds: [], snapshot: SAMPLE }); await saveRevision(r); }}
        onBackup={async () => download(`lantern-backup-${new Date().toISOString().slice(0, 10)}.json`, URL.createObjectURL(new Blob([await repo.exportBackup()], { type: 'application/json' })))}
        onClear={async () => { if (window.confirm('Delete ALL handovers stored on this device? This cannot be undone.')) { await repo.clearAll(); await refresh(); } }} />;
  }

  return (
    <div className="app">
      <a href="#main" className="skip">Skip to content</a>
      <header className="topbar no-print">
        <NightSky />
        <button className="brand" onClick={() => go({ name: 'home' })} aria-label="Lantern Handoff home">
          <span className="brand-mark"><LanternMark /></span> <span>Lantern Handoff</span>
        </button>
        <div className="readiness" aria-live="polite">
          <span className={`pill pill-${ready.state === 'ready' ? 'ok' : ready.state === 'checking' ? 'muted' : 'warn'}`} data-testid="offline-ready">
            {ready.state === 'ready' ? 'Ready offline' : ready.state === 'checking' ? 'Checking offline cache…' : ready.state === 'unsupported' ? 'Offline mode unsupported' : 'Not ready offline yet'}
          </span>
          <span className="pill pill-muted" title="Browser connectivity flag. Advisory only.">{ready.online ? 'Network: browser says online' : 'Network: offline'}</span>
          <button className="btn btn-small btn-ghost" onClick={() => go({ name: 'guide' })}>Judge guide</button>
        </div>
      </header>
      <div className="wrap no-print net-note-slot" aria-live="polite">
        {netNote === 'offline' ? (
          <p className="net-note net-note-night" data-testid="net-note">
            <strong>The network went dark. The lantern is lit.</strong> Everything here keeps working: create, scan, resolve. Handovers travel by QR.
          </p>
        ) : netNote === 'online' ? (
          <p className="net-note net-note-day" data-testid="net-note">
            <strong>Network is back.</strong> Nothing needs to sync. Your handovers were already stored on this device.
          </p>
        ) : null}
      </div>
      {error ? <div className="wrap"><Notice tone="error" title="Storage problem">{error}</Notice></div> : null}
      {ready.persisted === false ? (
        <div className="wrap no-print"><p className="storage-note">Browser may clear stored handovers under storage pressure. <button className="btn btn-link" onClick={() => void ready.requestPersist()}>Ask to keep data</button></p></div>
      ) : null}
      <main id="main" tabIndex={-1} className="wrap">{body}</main>
    </div>
  );
}

function Missing({ onHome }: { onHome: () => void }) {
  return <section className="panel"><Notice tone="info" title="Task not found">It may still be loading or was cleared.</Notice><button className="btn" onClick={onHome}>Back to tasks</button></section>;
}

function Dashboard({ tasks, onOpen, onNew, onReceive, onSample, onBackup, onClear }: {
  tasks: TaskState[] | null; onOpen: (id: string) => void; onNew: () => void; onReceive: () => void; onSample: () => void; onBackup: () => void; onClear: () => void;
}) {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<Status | 'all' | 'conflict'>('all');
  const conflicts = tasks?.filter((t) => t.conflict) ?? [];
  const list = useMemo(() => {
    if (!tasks) return [];
    const needle = q.trim().toLowerCase();
    return tasks
      .map((t) => ({ t, s: displaySnapshot(t)!, latest: t.tips.map((r) => r.createdAt).sort().at(-1)! }))
      .filter(({ t, s }) => (status === 'all' ? true : status === 'conflict' ? t.conflict : !t.conflict && s.status === status))
      .filter(({ s }) => !needle || [s.title, s.description, s.location, s.operator, s.shift].some((x) => x.toLowerCase().includes(needle)))
      .sort((a, b) => Number(b.t.conflict) - Number(a.t.conflict) || (a.latest < b.latest ? 1 : -1));
  }, [tasks, q, status]);
  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const t of tasks ?? []) if (!t.conflict) c[displaySnapshot(t)!.status] = (c[displaySnapshot(t)!.status] ?? 0) + 1;
    return c;
  }, [tasks]);

  return (
    <>
      <section className="hero" aria-labelledby="home-h">
        <h1 id="home-h">Shift handover that works when the network doesn’t.</h1>
        <p className="muted">Each QR carries the full task update. No server, no account. Scanning twice stores it once.</p>
        <div className="actions">
          <button className="btn btn-primary btn-lg" onClick={onNew}>Create handover</button>
          <button className="btn btn-lg" onClick={onReceive}>Receive QR</button>
          {conflicts.length ? <button className="btn btn-warn btn-lg" onClick={() => onOpen(conflicts[0].taskId)}>Review conflicts ({conflicts.length})</button> : null}
        </div>
      </section>
      <section className="panel" aria-labelledby="list-h">
        <div className="list-head">
          <h2 id="list-h">Tasks on this device <span className="muted">({tasks?.length ?? 0})</span></h2>
          <p className="counts muted">{STATUSES.map((s) => `${statusLabel(s)} ${counts[s] ?? 0}`).join(' · ')}{conflicts.length ? ` · Conflicts ${conflicts.length}` : ''}</p>
        </div>
        <div className="filters">
          <div className="field">
            <label htmlFor="search">Search</label>
            <input id="search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Title, location, operator…" />
          </div>
          <div className="field">
            <label htmlFor="filter">Status</label>
            <select id="filter" value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
              <option value="all">All</option>
              <option value="conflict">Needs conflict review</option>
              {STATUSES.map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}
            </select>
          </div>
        </div>
        {tasks === null ? <p role="status">Loading local data…</p> : tasks.length === 0 ? (
          <div className="empty">
            <p><strong>No handovers on this device yet.</strong></p>
            <p className="muted">Create one, receive a QR from a colleague, or add a clearly labelled fictional demo task.</p>
            <button className="btn" onClick={onSample}>Add fictional demo task</button>
          </div>
        ) : list.length === 0 ? <p className="empty muted">No tasks match this search or filter.</p> : (
          <ul className="tasks" data-testid="task-list">
            {list.map(({ t, s, latest }) => (
              <li key={t.taskId}>
                <button className="task" onClick={() => onOpen(t.taskId)}>
                  <span className="task-title">{s.title}</span>
                  <span className="chips">
                    {t.conflict ? <span className="chip chip-conflict">Conflict · {t.tips.length} versions</span> : <StatusChip status={s.status} />}
                    <PriorityChip priority={s.priority} />
                    {t.incomplete ? <span className="chip chip-incomplete">History incomplete</span> : null}
                  </span>
                  <span className="muted small">{s.location ? `${s.location} · ` : ''}{s.operator} · {fmtTime(latest)} · {t.revisions.length} rev</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="panel subtle" aria-labelledby="data-h">
        <h2 id="data-h" className="h-small">Device data</h2>
        <div className="actions">
          <button className="btn btn-small" onClick={onBackup} disabled={!tasks?.length}>Export JSON backup (not encrypted)</button>
          {tasks?.length ? <button className="btn btn-small" onClick={onSample}>Add fictional demo task</button> : null}
          <button className="btn btn-small btn-danger" onClick={onClear} disabled={!tasks?.length}>Clear all data…</button>
        </div>
      </section>
    </>
  );
}
