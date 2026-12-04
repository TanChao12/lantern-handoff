import type { ReactNode } from 'react';
import type { Priority, Status } from '../domain/schema';

export function LanternMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <path d="M24 12h16v5H24z" fill="#F2B85B" />
      <path d="M20 19h24l-3 30H23z" fill="none" stroke="#F2B85B" strokeWidth="3" strokeLinejoin="round" />
      <rect x="26" y="26" width="5" height="5" fill="#F5F2E9" />
      <rect x="33" y="26" width="5" height="5" fill="#F5F2E9" />
      <rect x="26" y="33" width="5" height="5" fill="#F5F2E9" />
      <rect x="33" y="40" width="5" height="3" fill="#F5F2E9" />
      <path d="M18 52h28" stroke="#F2B85B" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

const STATUS_LABEL: Record<Status, string> = { open: 'Open', 'in-progress': 'In progress', blocked: 'Blocked', done: 'Done' };
const PRIORITY_LABEL: Record<Priority, string> = { low: 'Low', normal: 'Normal', high: 'High', critical: 'Critical' };
export const statusLabel = (s: Status) => STATUS_LABEL[s];
export const priorityLabel = (p: Priority) => PRIORITY_LABEL[p];

export function StatusChip({ status }: { status: Status }) {
  return <span className={`chip chip-status-${status}`}>{STATUS_LABEL[status]}</span>;
}
export function PriorityChip({ priority }: { priority: Priority }) {
  return <span className={`chip chip-pri-${priority}`}>{PRIORITY_LABEL[priority]} priority</span>;
}

export function Notice({ tone, title, children, role }: { tone: 'ok' | 'warn' | 'error' | 'info'; title: string; children?: ReactNode; role?: 'status' | 'alert' }) {
  return (
    <div className={`notice notice-${tone}`} role={role ?? (tone === 'error' ? 'alert' : 'status')}>
      <strong>{title}</strong>
      {children ? <div>{children}</div> : null}
    </div>
  );
}

export const shortId = (id: string) => id.slice(0, 8);
export const fmtTime = (iso: string) => {
  const d = new Date(iso);
  return `${d.toISOString().slice(0, 16).replace('T', ' ')} UTC`;
};

export function download(name: string, href: string) {
  const a = document.createElement('a');
  a.href = href;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
