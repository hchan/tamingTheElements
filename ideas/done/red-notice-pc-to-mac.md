---
status: done
merge: 89da3f9cc
size: S
added: 2026-11-29
---
# Red notices PC to Mac

When a collected PC job turns red (pass to red), append one redacted notice to tte-gate/red-notices.jsonl (no repeats for the same failure set); coord:show lists unacknowledged notices first; CLI list/brief/idea/ack (idea writes an ideas/now file). If red-main.on is set and the red came from pc-gate, the brief says redmain:fix owns it. Files: new tools/ci/red-notice.ts, one guarded call in tools/ci/pc-gate.ts collect(), tools/ci/coord-state.ts, tests/repo/red-notice.test.ts. Start after pc-gate-stale-alarm merges (shared pc-gate.ts).

Acceptance: fake-queue red yields one notice shown by coord:show; no host/IP/user in output.
No src/core. No laptop gates; PC via the router or pnpm gpu:* only. Source: planner brief S5 (owner 2026-11-29 offload plan).
