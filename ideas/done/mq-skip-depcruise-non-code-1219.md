---
status: done
added: 2026-12-19
priority: medium
---

# merge:queue: skip depcruise when the diff has no code

Merges run serially at about 4.3 min each. The cheap check ran depcruise even for docs, ideas, markdown and asset-only diffs. `depcruiseNeeded` (tools/ci/merge-queue-pure.ts) now skips it unless the diff has a .ts/.tsx/.js/.mjs/.cjs file under src/, tools/ or tests/, or a package.json / tsconfig* / .dependency-cruiser* change. Typecheck and the tests/repo guard are unchanged. Prints `merge-queue: depcruise skipped (no code in diff)`.

## Files

- tools/ci/merge-queue-pure.ts
- tools/ci/merge-queue.ts
- tests/repo/merge-queue-depcruise-skip.test.ts
