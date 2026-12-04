# Requirements — Lantern Handoff

Audience: event-operations and facilities shift crews with unreliable connectivity. EARS style. Each ID maps to tests in `docs/TEST_REPORT.md`.

## R1 Create task
- R1.1 WHEN an operator submits the create form THE SYSTEM SHALL validate title 1–80, description 0–240, location 0–60, priority ∈ {low,normal,high,critical}, status ∈ {open,in-progress,blocked,done}, operator alias 1–32, shift 0–40.
- R1.2 IF validation fails THEN THE SYSTEM SHALL show field errors AND keep all input.
- R1.3 THE SYSTEM SHALL generate task and revision IDs with `crypto.randomUUID()`.

## R2 Dashboard
- R2.1 THE SYSTEM SHALL list tasks with derived status, priority, conflict and incomplete-history flags, counts, search and status filter, and an empty state.

## R3 Edit as immutable revision
- R3.1 WHEN a task is updated THE SYSTEM SHALL store a new revision (full snapshot, new ID, same task ID, parent = current tip) and never modify stored revisions.
- R3.2 THE SYSTEM SHALL NOT choose a winner by timestamp. Detail view SHALL show revision history.

## R4 QR export
- R4.1 THE SYSTEM SHALL encode `{type:"lantern.handoff", v:1, revision, digest}` as canonical JSON (recursively sorted keys, sorted parent IDs) with SHA-256 over canonical UTF-8 revision bytes.
- R4.2 IF the encoded envelope exceeds 900 UTF-8 bytes THEN THE SYSTEM SHALL refuse with an actionable message and SHALL NOT truncate.
- R4.3 THE SYSTEM SHALL render a black-on-white QR, error correction M, 4-module quiet zone, with a readable summary, print and PNG download.

## R5 Import
- R5.1 THE SYSTEM SHALL decode QR pixels locally (jsQR via canvas) from a chosen image or live camera; IF camera is denied THEN THE SYSTEM SHALL offer image upload and stop media tracks on exit.
- R5.2 THE SYSTEM SHALL check payload size before parsing, validate with a strict schema (type, version, lengths, UUIDs, 0–2 distinct parents, no self-parent, enums) and verify the digest.
- R5.3 THE SYSTEM SHALL show a preview and require explicit confirmation before storing; text SHALL render as text.
- R5.4 THE SYSTEM SHALL report success, already received, conflict, incomplete history, or rejection.

## R6 Deduplicate
- R6.1 WHEN a revision with a known ID and equal digest arrives THE SYSTEM SHALL store nothing (idempotent, including concurrent imports).
- R6.2 WHEN a known ID arrives with a different digest THE SYSTEM SHALL reject it as a collision and never overwrite.

## R7 Reconcile
- R7.1 THE SYSTEM SHALL derive tips (revisions not referenced as parent within the task) from a per-task DAG.
- R7.2 IF a parent is unknown THEN THE SYSTEM SHALL keep the revision and flag incomplete history.
- R7.3 THE SYSTEM SHALL reject cross-task links (both directions) and cycles, including cycles closed by a late import, leaving the store unchanged.
- R7.4 WHEN a task has >1 tip THE SYSTEM SHALL flag a conflict, show tips side by side, and let a human pick fields; resolution SHALL create a revision with both tips as parents. With >2 tips, the rest stay flagged.
- R7.5 Importing an ancestor after its descendant SHALL NOT change the current tip.

## R8 Offline
- R8.1 THE SYSTEM SHALL precache the app shell and all assets; navigation fallback within scope.
- R8.2 THE SYSTEM SHALL show "Ready offline" only when a service worker controls the page AND the shell is in cache; connectivity flag is advisory.
- R8.3 Data SHALL persist in IndexedDB across offline reloads. First-ever load needs network (documented).

## R9 UX
- R9.1 Responsive 360px→desktop, labelled controls, keyboard reachable, visible focus, status not by colour only, ≥44px targets, recoverable errors.

## R10 P1
- R10.1 JSON backup (labelled not encrypted), print card, PNG download, camera scan, fictional demo seed, clear-all with confirm.
