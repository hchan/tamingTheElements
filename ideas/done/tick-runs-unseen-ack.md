---
status: done
added: 2026-11-30
---
# Coordinator tick runs `unseen --ack`

pc-runs-unseen-ack added `tsx tools/ci/pc-run-ledger.ts unseen --ack` and the coord:show "== pc runs ==" section, but nothing calls the ack from the tick, so rows stay unseen forever.

Goal: the coordinator tick (`.claude/rules/coordinator-loop.md` rule 1 and the script the tick runs) calls `unseen --ack` after coord:show prints the section; a test pins the rule text and the call.
Acceptance: rows shown once are not shown on the next tick; test fails without the change.
