import Dexie, { type Table } from 'dexie';
import { revisionDigest } from '../domain/canonical';
import { checkLinks, deriveTaskState, type TaskState } from '../domain/revisionGraph';
import { RevisionSchema, type Envelope, type Revision } from '../domain/schema';

export interface StoredRevision extends Revision {
  digest: string;
  receivedAt: string;
  origin: 'local' | 'import';
}

export class LanternDB extends Dexie {
  revisions!: Table<StoredRevision, string>;
  constructor(name = 'lantern-handoff') {
    super(name);
    this.version(1).stores({ revisions: 'revisionId, taskId, *parentIds' });
  }
}

export type SaveOutcome =
  | { kind: 'created'; revision: StoredRevision; state: TaskState }
  | { kind: 'duplicate'; revision: StoredRevision; state: TaskState }
  | { kind: 'collision'; reason: string }
  | { kind: 'rejected'; reason: string };

const strip = ({ digest: _d, receivedAt: _r, origin: _o, ...rev }: StoredRevision): Revision => rev;

export class Repository {
  constructor(readonly db: LanternDB) {}

  async all(): Promise<Revision[]> {
    return (await this.db.revisions.toArray()).map(strip);
  }

  async taskState(taskId: string): Promise<TaskState> {
    const revs = (await this.db.revisions.where('taskId').equals(taskId).toArray()).map(strip);
    return deriveTaskState(taskId, revs);
  }

  async count(): Promise<number> {
    return this.db.revisions.count();
  }

  /** Persist a locally authored revision (validated). */
  saveLocal(r: Revision): Promise<SaveOutcome> {
    return this.save(r, 'local');
  }

  /** Persist an already digest-verified envelope. Idempotent; never overwrites. */
  importEnvelope(e: Envelope): Promise<SaveOutcome> {
    return this.save(e.revision, 'import', e.digest);
  }

  private async save(input: Revision, origin: StoredRevision['origin'], expectedDigest?: string): Promise<SaveOutcome> {
    const parsed = RevisionSchema.safeParse(input);
    if (!parsed.success) return { kind: 'rejected', reason: parsed.error.issues[0].message };
    const r = { ...parsed.data, parentIds: [...parsed.data.parentIds].sort() };
    const digest = await revisionDigest(r); // computed outside the transaction (non-IDB promise)
    if (expectedDigest && expectedDigest !== digest) return { kind: 'rejected', reason: 'digest mismatch' };
    try {
      return await this.db.transaction('rw', this.db.revisions, async () => {
        const existing = await this.db.revisions.get(r.revisionId);
        if (existing) {
          if (existing.digest === digest) return { kind: 'duplicate', revision: existing, state: await this.taskState(r.taskId) } as const;
          return { kind: 'collision', reason: 'A different revision with this ID is already stored. Nothing was overwritten.' } as const;
        }
        // Only revisions that could link to r matter: same-task, its parents, and children referencing it.
        const related = new Map<string, Revision>();
        const parents = await this.db.revisions.bulkGet(r.parentIds);
        const children = await this.db.revisions.where('parentIds').equals(r.revisionId).toArray();
        const sameTask = await this.db.revisions.where('taskId').equals(r.taskId).toArray();
        for (const s of [...parents, ...children, ...sameTask]) if (s) related.set(s.revisionId, strip(s));
        const check = checkLinks(r, related);
        if (!check.ok) return { kind: 'rejected', reason: check.reason } as const;
        const stored: StoredRevision = { ...r, digest, receivedAt: new Date().toISOString(), origin };
        await this.db.revisions.add(stored);
        return { kind: 'created', revision: stored, state: await this.taskState(r.taskId) } as const;
      });
    } catch (err) {
      if ((err as Error)?.name === 'ConstraintError') {
        const existing = await this.db.revisions.get(r.revisionId);
        if (existing?.digest === digest) return { kind: 'duplicate', revision: existing, state: await this.taskState(r.taskId) };
        return { kind: 'collision', reason: 'A different revision with this ID is already stored.' };
      }
      throw err;
    }
  }

  async clearAll(): Promise<void> {
    await this.db.revisions.clear();
  }

  async exportBackup(): Promise<string> {
    const revisions = await this.db.revisions.toArray();
    return JSON.stringify({ type: 'lantern.backup', v: 1, note: 'NOT encrypted', exportedAt: new Date().toISOString(), revisions }, null, 2);
  }
}
