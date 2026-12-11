---
status: done
added: 2026-12-08
sim: no
size: S
---

# e2e-free-port-support-b

Follow-up to e2e-free-port-support-a. Four e2e specs still define the same local `freePort(): Promise<number>` (identical copies, md5 checked): `tests/e2e/online-p2-action-bar.spec.ts`, `tests/e2e/online-result.spec.ts`, `tests/e2e/min-text-shots.spec.ts`, `tests/e2e/chat-screenshot.spec.ts`.

Switch each to `import { freePort } from './support/free-port'`, drop the local copy and any now-unused `createServer` import from `node:net`.

Checks: typecheck, eslint on changed files. No e2e run (nightly). Label: no new tests, no gate change.
