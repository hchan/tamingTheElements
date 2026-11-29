---
status: done
added: 2026-11-27
---

# Merge backlog: remove touch-first first-run and tour branches

Finished unmerged branch (chunk 06). Follows the owner's no-phone/touch decision (2026-11-19).

| Branch | Commits | Chain | What | Dup | Next |
|---|---|---|---|---|---|
| wt-idea-touch | 6609fa17 | queued | removes touch-first branches in first-run-hint.ts, tour.ts, tour-controls.ts + their tests (8 files, -67 lines net); dead-touch-code-remaining idea updated | no | merge via merge:queue |

- Touches src/core, goldens or shared files: no (src/game/app only).
- Conflict watch: tour.ts is also changed by wt-long-app8 and first-run-hint.ts by wt-long-app16 (see merge-long-app-splits). Merge touch first, then rebase the splits.

Progress (2026-11-28): not yet merged, still ahead of main: wt-idea-touch(1) wt-long-app16(1) wt-long-app8(1).

Evidence (2026-11-29): commit 56773ab6b (Remove touch-first first-run and tour copy); the branch content landed under another sha.
