import { useEffect, useState } from 'react';
import type { Revision } from '../domain/schema';
import { encodeRevision } from '../transfer/codec';
import { qrDataUrl } from '../transfer/qr';
import { PriorityChip, StatusChip, download, fmtTime, shortId } from '../components/ui';

export function Share({ revision, onDone }: { revision: Revision; onDone: () => void }) {
  const [qr, setQr] = useState<{ url: string; bytes: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    (async () => {
      const enc = await encodeRevision(revision);
      if (!enc.ok) return live && setError(enc.error);
      const url = await qrDataUrl(enc.text);
      if (live) setQr({ url, bytes: enc.bytes });
    })().catch((e) => live && setError(`Could not draw QR: ${(e as Error).message}`));
    return () => {
      live = false;
    };
  }, [revision]);
  const s = revision.snapshot;
  return (
    <section className="panel share" aria-labelledby="share-h">
      <div className="share-head no-print">
        <h2 id="share-h">Handover card</h2>
        <p className="muted">This QR <em>is</em> the data: no link, no server. Anyone who can see it can read it.</p>
      </div>
      {error ? <div className="notice notice-error" role="alert"><strong>Cannot create QR.</strong> {error}</div> : null}
      <div className="card-print">
        <div className="qr-frame">
          {qr ? <img src={qr.url} alt={`QR handover for task ${s.title}, revision ${shortId(revision.revisionId)}`} className="qr" data-testid="handover-qr" /> : !error ? <p role="status">Drawing QR…</p> : null}
        </div>
        <div className="card-summary">
          <p className="eyebrow">Lantern Handoff · revision {shortId(revision.revisionId)}</p>
          <h3>{s.title}</h3>
          <p className="chips"><StatusChip status={s.status} /> <PriorityChip priority={s.priority} /></p>
          {s.description ? <p className="notes">{s.description}</p> : null}
          <dl className="meta">
            {s.location ? <><dt>Location</dt><dd>{s.location}</dd></> : null}
            <dt>Operator</dt><dd>{s.operator}{s.shift ? ` · ${s.shift}` : ''}</dd>
            <dt>Written</dt><dd>{fmtTime(revision.createdAt)}</dd>
            {qr ? <><dt>Payload</dt><dd>{qr.bytes} / 900 bytes · SHA-256 checked</dd></> : null}
          </dl>
        </div>
      </div>
      <ol className="steps no-print">
        <li>On the receiving device, open Lantern Handoff (it works offline once loaded before).</li>
        <li>Tap <strong>Receive QR</strong>, then scan with the camera or choose a photo of this card.</li>
        <li>Check the preview and confirm. Scanning twice is safe: it is stored once.</li>
      </ol>
      <div className="actions no-print">
        <button className="btn btn-primary" onClick={() => window.print()} disabled={!qr}>Print card</button>
        <button className="btn" disabled={!qr} onClick={() => qr && download(`lantern-${shortId(revision.taskId)}-${shortId(revision.revisionId)}.png`, qr.url)}>Download QR image</button>
        <button className="btn" onClick={onDone}>Back to task</button>
      </div>
    </section>
  );
}
