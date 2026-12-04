export function Guide({ onClose }: { onClose: () => void }) {
  return (
    <section className="panel guide" aria-labelledby="guide-h">
      <h2 id="guide-h">Judge guide: two-device test (about 3 minutes)</h2>
      <ol className="steps">
        <li><strong>Prepare both devices online.</strong> Open this site on device A and device B (or two separate browser profiles). Wait for <em>Ready offline</em> in the top bar.</li>
        <li><strong>Go offline.</strong> Turn on airplane mode (or disconnect Wi-Fi). Reload: the app still opens.</li>
        <li><strong>Device A:</strong> Create handover → fill title and alias → Save. The QR card appears.</li>
        <li><strong>Device B:</strong> Receive QR → Scan with camera (or choose a photo/screenshot of the QR) → check preview → Confirm import.</li>
        <li><strong>Scan the same QR again on B.</strong> It says <em>Already received</em>; the task still has 1 revision.</li>
        <li><strong>Conflict:</strong> on A and B, both Update the task differently. Exchange the new QR cards. Each device shows <em>Conflict · 2 versions</em>. Review conflict → pick fields → Save resolution.</li>
        <li><strong>Reload offline</strong>: all records remain.</li>
      </ol>
      <h3>What this does not do</h3>
      <ul className="muted">
        <li>No encryption or signatures. The SHA-256 digest only detects accidental corruption. Use non-sensitive aliases.</li>
        <li>First-ever load needs internet. After that, no network is used.</li>
        <li>One revision per QR. No bulk sync.</li>
      </ul>
      <button className="btn btn-primary" onClick={onClose}>Back to tasks</button>
    </section>
  );
}
