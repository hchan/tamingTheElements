---
status: done
added: 2026-12-01
sim: no
size: S
---

# PC load review: client.ts fixes

Reviewer Majors in tools/gpu-queue/client.ts:
- 5 (client side): submitRaw cannot pass `--force` to ctl.py submit-raw; add a `force` parameter.
- 7: joinWait with an already aborted signal left mine.p unhandled (unhandled rejection).
- 8: capList cached `[]` forever after one failed `version` call; cache only successes.
- 9: unreachable tolerance was 11 tries at 2 s; make it time-based (about 2 min) and print an attach/cancel hint for a queued job (no hosts).

Follow-up (other builders/callers, not edited here): pass `force` from pc:gate submit --force, flake runs and TTE_E2E_FRESH=1.
