# ADR-0023 — No in-app export or import for the Play release

- **Status:** accepted
- **Date:** 2026-12-15

## Context

[ADR-0015](./0015-post-migration-durability.md) required in-app export and import (its option 1)
before any Play submission, tracked as #200 (NBD-91). The code was built in `src/backup/` and a
backup route. While planning the Play release, the owner decided the first Play release should not
offer it.

## Decision

The Play release (2.0.0) has no in-app export or import. The backup screen, its route and
`src/backup/` are deleted, not hidden (#305). #200 is closed as not planned.

Android Auto Backup and device transfer (ADR-0015 option 2, `plugins/withNabdBackup.cjs`) stay on.
They are the only way a user's data survives a reinstall or a new phone.

Rejected: keep the module but remove its entry point (dead code the tests still carry); ship
export/import as ADR-0015 required (the owner does not want it in this release).

## Consequences

- This supersedes ADR-0015's rule that export and import ship before Play. ADR-0015's option 2
  remains in force.
- A user without Android backup enabled loses all data when they uninstall. No screen, release
  note, store listing or policy text may claim more protection than Android backup provides.
- `android.permission.READ_EXTERNAL_STORAGE` and `WRITE_EXTERNAL_STORAGE` were kept for the
  document and file-system modules backup used. They are now blocked in `app.json` (#253), because
  `expo` itself still depends on `expo-file-system`, whose manifest declares them.
- To bring export and import back, start from the git history of `src/backup/` before this ADR's
  removal commit, and reopen #200.
