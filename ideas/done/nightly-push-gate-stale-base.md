---
status: done
priority: high
added: 2026-12-08
sim: no
size: S
---

# Nightly push gate refuses a stale base

The 02:00 push gates an older tested sha (904 first-parent commits behind main) and gate.ts exits 9, blocking the push. Pass TTE_GATE_ALLOW_STALE=1 to that one gate child only.
