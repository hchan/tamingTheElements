---
status: idea
added: 2026-11-28
priority: medium
sim: no
size: S
---

# pool-check-next-lists-candidates

**Goal:** When ready.md is empty, `pool:check --next` lists launchable brainstorm candidates instead of printing `none`.

**Why:** An empty ready.md stalls the always-10 refill even though ideas/brainstorm has unclaimed S ideas.

**Acceptance:** Test with empty ready.md and two brainstorm ideas, one with a held claim: output lists only the launchable one; `none` only when nothing is launchable.
