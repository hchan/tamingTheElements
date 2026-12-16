---
status: idea
added: 2026-12-16
sim: no
priority: medium
---

# PC short lane starves behind long holders (design note)

Today three builders (stage-hazards-spec-verify, damage-numbers-setting-e2e, axe-moderate-ratchet) cancelled PC short jobs after 20+ min queued behind long holders; their runs are still owed.
Idea: the router reports queue position and ETA, and a builder that gives up files an owed-run idea automatically (see [e2e-owed-runs-collector-1216](../done/e2e-owed-runs-collector-1216.md)); or the short lane gets priority over idle holders.
Hot spots (tools/ci/e2e-route-remote.ts): `QueueBusy` class at line 267; `maxWaitSec` option at 274; the gate at line 332 (`if (o.maxWaitSec !== undefined && q.ahead) await waitTurn(...)`); `waitTurn` at 336-354 cancels only our own job and throws `QueueBusy` past `maxWaitSec`. tools/ci/e2e-route.ts: `routeQueued` (line 187) turns QueueBusy into 'busy'; the short lane passes `limits.pcBusyWaitSec` only when a Mac fallback is allowed (line 250), otherwise it waits unbounded.
Test: a tools/ci unit test of waitTurn with a fake `ahead` showing the position/ETA line.
Acceptance: design note decided (ETA line vs priority); a follow-up build idea is filed if it needs code.

## Status 2026-12-16

Built: `e2e owed:` line on abandoned wait or cancel, plus a queue position line per poll (tools/ci/e2e-route-remote.ts). Open: ETA (no duration data from the queue client) and short-lane priority over idle holders; the unbounded short wait (no Mac fallback) still never gives up.

- Triage 2026-12-16 (brainstorm-stale-triage-1216): partly built (6f9fb20f3, on main); ETA and short-lane priority are design decisions that still need a call, so the idea stays open.
