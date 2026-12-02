---
status: idea
added: 2026-12-02
---
# pc-gate readNightly reads a corrupt nightly-status.json as idle

`readNightly` in tools/ci/pc-gate.ts (and `readNightlyStart`) swallow a parse error and return `idle` / `null` silently, so a torn nightly-status.json lets the PC gate run during the nightly. Make it loud (one stderr line naming the file) and pick the safe direction (treat as pending) while keeping a missing file idle. Test: corrupt file -> pending plus a line. Split from merge-queue-freeze-unreadable-fails-open because pc-gate.ts is a separate file.
