import type { Revision, Snapshot } from './schema';

export interface TaskState {
  taskId: string;
  revisions: Revision[];
  tips: Revision[];
  current: Revision | null; // set only when exactly one tip
  conflict: boolean;
  missingParents: string[]; // referenced but unknown => incomplete history
  incomplete: boolean;
}

export type LinkCheck = { ok: true } | { ok: false; reason: string };

/**
 * Validate adding `r` to the set of known revisions (all tasks) without breaking invariants:
 * no known cross-task links in either direction, no cycles (including ones completed by a late import).
 */
export function checkLinks(r: Revision, known: ReadonlyMap<string, Revision>): LinkCheck {
  for (const p of r.parentIds) {
    const parent = known.get(p);
    if (parent && parent.taskId !== r.taskId) return { ok: false, reason: `parent ${p} belongs to a different task` };
  }
  for (const k of known.values()) {
    if (k.parentIds.includes(r.revisionId) && k.taskId !== r.taskId)
      return { ok: false, reason: `known revision ${k.revisionId} of another task references this revision` };
  }
  // Cycle: walking ancestors from r's parents (with r included in the graph) reaches r.
  const stack = [...r.parentIds];
  const seen = new Set<string>();
  while (stack.length) {
    const id = stack.pop()!;
    if (id === r.revisionId) return { ok: false, reason: 'revision would create a cycle in history' };
    if (seen.has(id)) continue;
    seen.add(id);
    const node = known.get(id);
    if (node) stack.push(...node.parentIds);
  }
  return { ok: true };
}

/** Derive state for one task purely from its revision graph. Never picks a winner by timestamp. */
export function deriveTaskState(taskId: string, all: Revision[]): TaskState {
  const revisions = all.filter((r) => r.taskId === taskId);
  const ids = new Set(revisions.map((r) => r.revisionId));
  const referenced = new Set<string>();
  const missing = new Set<string>();
  for (const r of revisions)
    for (const p of r.parentIds) {
      referenced.add(p);
      if (!ids.has(p)) missing.add(p);
    }
  const tips = revisions.filter((r) => !referenced.has(r.revisionId)).sort((a, b) => (a.revisionId < b.revisionId ? -1 : 1));
  const missingParents = [...missing].sort();
  return {
    taskId,
    revisions: [...revisions].sort((a, b) => (a.createdAt === b.createdAt ? (a.revisionId < b.revisionId ? -1 : 1) : a.createdAt < b.createdAt ? -1 : 1)),
    tips,
    current: tips.length === 1 ? tips[0] : null,
    conflict: tips.length > 1,
    missingParents,
    incomplete: missingParents.length > 0,
  };
}

export function deriveAll(all: Revision[]): TaskState[] {
  const taskIds = [...new Set(all.map((r) => r.taskId))];
  return taskIds.map((t) => deriveTaskState(t, all));
}

/** Snapshot to show in lists: the single tip, or the first tip (deterministic) flagged as conflict. */
export function displaySnapshot(s: TaskState): Snapshot | null {
  return (s.current ?? s.tips[0])?.snapshot ?? null;
}

export function newRevision(input: {
  taskId?: string;
  parentIds: string[];
  snapshot: Snapshot;
  author?: string;
  now?: Date;
}): Revision {
  return {
    taskId: input.taskId ?? crypto.randomUUID(),
    revisionId: crypto.randomUUID(),
    parentIds: [...input.parentIds].sort(),
    snapshot: { ...input.snapshot },
    createdAt: (input.now ?? new Date()).toISOString(),
    author: input.author ?? input.snapshot.operator,
  };
}

export const SNAPSHOT_FIELDS: (keyof Snapshot)[] = ['title', 'status', 'priority', 'description', 'location', 'operator', 'shift'];

export function diffFields(a: Snapshot, b: Snapshot): (keyof Snapshot)[] {
  return SNAPSHOT_FIELDS.filter((f) => a[f] !== b[f]);
}
