import { z } from 'zod';

export const PRIORITIES = ['low', 'normal', 'high', 'critical'] as const;
export const STATUSES = ['open', 'in-progress', 'blocked', 'done'] as const;
export type Priority = (typeof PRIORITIES)[number];
export type Status = (typeof STATUSES)[number];

/** Max UTF-8 bytes of the canonical encoded envelope (R4). */
export const MAX_ENVELOPE_BYTES = 900;

const uuid = z
  .string()
  .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/, 'invalid UUID');

const noControl = (s: string) => !/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(s);
const text = (min: number, max: number) =>
  z.string().refine(noControl, 'control characters not allowed').refine((s) => s.trim().length >= min, `at least ${min} character(s) required`).refine((s) => [...s].length <= max, `at most ${max} characters`);

export const SnapshotSchema = z
  .object({
    title: text(1, 80),
    description: text(0, 240),
    location: text(0, 60),
    priority: z.enum(PRIORITIES),
    status: z.enum(STATUSES),
    operator: text(1, 32),
    shift: text(0, 40),
  })
  .strict();
export type Snapshot = z.infer<typeof SnapshotSchema>;

export const RevisionSchema = z
  .object({
    taskId: uuid,
    revisionId: uuid,
    parentIds: z.array(uuid).max(2),
    snapshot: SnapshotSchema,
    createdAt: z.string().datetime({ offset: false }),
    author: text(1, 32),
  })
  .strict()
  .superRefine((r, ctx) => {
    if (r.parentIds.includes(r.revisionId)) ctx.addIssue({ code: 'custom', message: 'revision cannot be its own parent' });
    if (new Set(r.parentIds).size !== r.parentIds.length) ctx.addIssue({ code: 'custom', message: 'duplicate parent IDs' });
    if (r.revisionId === r.taskId) ctx.addIssue({ code: 'custom', message: 'revision ID must differ from task ID' });
  });
export type Revision = z.infer<typeof RevisionSchema>;

export const EnvelopeSchema = z
  .object({
    type: z.literal('lantern.handoff'),
    v: z.literal(1),
    revision: RevisionSchema,
    digest: z.string().regex(/^[0-9a-f]{64}$/, 'digest must be 64 hex chars'),
  })
  .strict();
export type Envelope = z.infer<typeof EnvelopeSchema>;
