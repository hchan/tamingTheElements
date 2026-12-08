---
status: done
added: 2026-11-30
---

# pc-probe detail and unavailable consumers (review minors)

Minors from review:
- Doc default of timeoutMs at pc-probe.ts:46 is wrong.
- gate-pc-down.ts:15 comment disagrees with the 65 s worst case.
- pc-gate.ts status prints a stale hint when the PC is down.

Acceptance: all three corrected; a test pins the status output when down.
