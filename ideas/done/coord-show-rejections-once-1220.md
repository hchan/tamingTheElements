---
status: done
priority: medium
class: process
added: 2026-12-20
---
# coord:show prints each merge-queue rejection once

`pnpm coord:show` repeated the same `note: rc N ... requeue branch <b> ("subject")` lines under ready.md every tick.
Each distinct key (branch + rc + subject) now prints once, then is recorded in `<main checkout>/.scratch/coord-rejections-seen.json`
(gitignored); `pnpm coord:show --all` shows them again. A new rc for the same branch prints again.
Test: tests/repo/coord-show-rejections-once.test.ts. Code: tools/ci/coord-ready-notes.ts (`dropSeenNotes`), tools/ci/coord-state.ts.

## Outcome

Done. Test: tests/repo/coord-show-rejections-once.test.ts. Unknown flags exit 2 with a usage line.
