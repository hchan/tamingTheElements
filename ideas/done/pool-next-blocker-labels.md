---
status: done
added: 2026-11-30
sim: no | size: S | blocked-by: none
---

# pool:check --next prints the blocker per candidate

pool:check --next should print, per candidate, why it is not launchable: sim-held, itch, art, claimed.
Today it only prints none or a name, hiding the reason.
Test: each blocker label appears for a fixture candidate.

Sim: no
