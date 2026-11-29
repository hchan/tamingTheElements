---
status: idea
added: 2026-11-29
size: S
sim: no
---

# online-result.spec.ts: #game top 109.9 px vs allowed 0-2 px

The layout assert in `online-result.spec.ts` sees `#game` at top 109.9 px where 0-2 px is allowed. This is a client layout question (something above the canvas, or a stale assert), not relay-side; see [online-result-relay-reds-evidence](online-result-relay-reds-evidence.md). Decided by the 06:00 UTC 2026-11-29 nightly run: if it still fails there, find what pushes `#game` down and fix the layout or the assert.
