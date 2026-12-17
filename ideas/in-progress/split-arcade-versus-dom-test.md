---
status: in-progress
added: 2026-12-17
priority: medium
size: S
sim: no
---

# Split arcade-versus.dom.test.ts

`src/game/app/arcade-versus.dom.test.ts` (498 lines, one describe) is split with no assertion changes:
`arcade-versus-test-helpers.ts` (shared mock state, mock factories, hooks, `submit`/`setSel`/`lastOpts`/`result`),
`arcade-versus-flow.dom.test.ts` (picker, loading, results; 202 lines) and
`arcade-versus-hint-mount.dom.test.ts` (key hint, join-in, errors, mounting; 226 lines).
Passing tests: 25 before, 25 after. Checked: dom project, repo-map and no-dom-imports-in-tests repo tests, typecheck.
