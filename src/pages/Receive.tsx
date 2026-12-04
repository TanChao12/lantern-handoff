import { useEffect, useRef, useState } from 'react';
import { repo } from '../app/store';
import type { SaveOutcome } from '../data/repository';
import { diffFields, displaySnapshot, type TaskState } from '../domain/revisionGraph';
import type { Envelope } from '../domain/schema';
import { decodeEnvelope } from '../transfer/codec';
import { decodeFile, decodeImageData } from '../transfer/qr';
import { Notice, PriorityChip, StatusChip, fmtTime, shortId } from '../components/ui';

type Preview = { envelope: Envelope; existingTask: TaskState | null; alreadyStored: boolean };

export function Receive({ onOpenTask, onChanged }: { onOpenTask: (taskId: string) => void; onChanged: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [outcome, setOutcome] = useState<SaveOutcome | null>(null);
  const [camera, setCamera] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleText = async (raw: string) => {
    setOutcome(null);
    const d = await decodeEnvelope(raw);
    if (!d.ok) return setError(d.error);
    setError(null);
    const r = d.envelope.revision;
    const stored = await repo.db.revisions.get(r.revisionId);
    const state = await repo.taskState(r.taskId);
    setPreview({ envelope: d.envelope, existingTask: state.revisions.length ? state : null, alreadyStored: !!stored && stored.digest === d.envelope.digest });
    if (stored && stored.digest !== d.envelope.digest) setError('This QR reuses a revision ID that is already stored with different content. It was not imported and nothing was overwritten.');
  };

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    setBusy(true);
    setPreview(null);
    try {
      const text = await decodeFile(f);
      if (!text) setError('No QR code found in that image. Try a sharper, well-lit photo with the whole code visible.');
      else await handleText(text);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const confirm = async () => {
    if (!preview) return;
    setBusy(true);
    const res = await repo.importEnvelope(preview.envelope);
    setBusy(false);
    setOutcome(res);
    setPreview(null);
    onChanged();
  };

  return (
    <section className="panel" aria-labelledby="recv-h">
      <h2 id="recv-h">Receive a handover</h2>
      <p className="muted">Decoding happens on this device. Images are never uploaded.</p>
      <div className="actions">
        <button className="btn btn-primary" onClick={() => setCamera((c) => !c)} aria-pressed={camera}>{camera ? 'Stop camera' : 'Scan with camera'}</button>
        <label className="btn file-btn">
          Choose QR image
          <input ref={fileRef} type="file" accept="image/*" data-testid="qr-file" onChange={(e) => void onFile(e.target.files?.[0])} />
        </label>
      </div>
      {camera ? <CameraScanner onText={(t) => { setCamera(false); void handleText(t); }} onFail={(m) => { setCamera(false); setError(m); }} /> : null}
      {busy ? <p role="status">Working…</p> : null}
      {error ? <Notice tone="error" title="Not imported">{error}</Notice> : null}
      {preview && !error ? <PreviewCard p={preview} onConfirm={confirm} onCancel={() => setPreview(null)} busy={busy} /> : null}
      {outcome ? <OutcomeNotice o={outcome} onOpen={onOpenTask} /> : null}
    </section>
  );
}

function PreviewCard({ p, onConfirm, onCancel, busy }: { p: Preview; onConfirm: () => void; onCancel: () => void; busy: boolean }) {
  const r = p.envelope.revision;
  const s = r.snapshot;
  const before = p.existingTask ? displaySnapshot(p.existingTask) : null;
  const changed = before ? diffFields(before, s) : [];
  if (p.alreadyStored)
    return <Notice tone="ok" title="Already received">This exact revision ({shortId(r.revisionId)}) is already on this device. Nothing new was stored.</Notice>;
  return (
    <div className="preview" data-testid="import-preview">
      <h3>Preview: {p.existingTask ? 'update to a task you have' : 'new task'}</h3>
      <p className="eyebrow">Revision {shortId(r.revisionId)} · by {r.author} · {fmtTime(r.createdAt)}</p>
      <p className="preview-title">{s.title}</p>
      <p className="chips"><StatusChip status={s.status} /> <PriorityChip priority={s.priority} /></p>
      {s.description ? <p className="notes">{s.description}</p> : null}
      {s.location ? <p className="muted">Location: {s.location}</p> : null}
      {before ? (
        <p className="muted">{changed.length ? `Changes from your current view: ${changed.join(', ')}.` : 'Same field values as your current view.'}</p>
      ) : null}
      {r.parentIds.length && !p.existingTask ? <p className="muted">It builds on earlier history you do not have yet; it will be marked incomplete.</p> : null}
      <div className="actions">
        <button className="btn btn-primary" onClick={onConfirm} disabled={busy}>Confirm import</button>
        <button className="btn" onClick={onCancel}>Discard</button>
      </div>
    </div>
  );
}

function OutcomeNotice({ o, onOpen }: { o: SaveOutcome; onOpen: (id: string) => void }) {
  if (o.kind === 'collision' || o.kind === 'rejected') return <Notice tone="error" title="Not imported">{o.reason}</Notice>;
  const st = o.state;
  const open = <button className="btn btn-link" onClick={() => onOpen(st.taskId)}>Open task</button>;
  if (o.kind === 'duplicate') return <Notice tone="ok" title="Already received">Nothing new was stored. {open}</Notice>;
  return (
    <div data-testid="import-result">
      <Notice tone="ok" title="Handover stored">Revision {shortId(o.revision.revisionId)} saved on this device. {open}</Notice>
      {st.conflict ? <Notice tone="warn" title="Conflict needs review">This task now has {st.tips.length} parallel versions. Nothing was overwritten.</Notice> : null}
      {st.incomplete ? <Notice tone="info" title="History incomplete">{st.missingParents.length} earlier revision(s) are referenced but not on this device yet.</Notice> : null}
    </div>
  );
}

function CameraScanner({ onText, onFail }: { onText: (t: string) => void; onFail: (msg: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    let stream: MediaStream | null = null;
    let raf = 0;
    let stopped = false;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    const tick = () => {
      const v = videoRef.current;
      if (stopped || !v) return;
      if (v.readyState >= 2 && v.videoWidth) {
        const scale = Math.min(1, 960 / Math.max(v.videoWidth, v.videoHeight));
        canvas.width = Math.round(v.videoWidth * scale);
        canvas.height = Math.round(v.videoHeight * scale);
        ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
        const t = decodeImageData(ctx.getImageData(0, 0, canvas.width, canvas.height));
        if (t) return onText(t);
      }
      raf = requestAnimationFrame(tick);
    };
    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) return onFail('Camera is not available in this browser. Choose a QR image instead.');
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
        if (stopped) return stream.getTracks().forEach((t) => t.stop());
        const v = videoRef.current!;
        v.srcObject = stream;
        await v.play();
        raf = requestAnimationFrame(tick);
      } catch (e) {
        onFail(`Camera unavailable (${(e as Error).name}). Allow camera access, or choose a photo of the QR instead.`);
      }
    })();
    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="camera">
      <video ref={videoRef} muted playsInline aria-label="Camera viewfinder" />
      <p className="muted">Hold the QR inside the frame. Scanning stops automatically.</p>
    </div>
  );
}
