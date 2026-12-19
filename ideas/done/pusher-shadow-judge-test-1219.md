---
status: done
added: 2026-12-19
sim: no
size: S
priority: medium
---

# Pin shadowJudge in tools/ci/pusher.ts

`shadowJudge` (the shadow evidence verdict printed on each push) has no direct test of its verdicts and line prefixes. Add tests/repo/pusher-shadow-judge.test.ts with fake PusherDeps and a temp ledger under `.scratch/`: undefined without `evidencePath`, never throws, and allow, refuse, unknown-tree and unavailable asserted with exact line prefixes. No git, no network.

## Files

- tests/repo/pusher-shadow-judge.test.ts (new)
