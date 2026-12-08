---
status: done
added: 2026-11-30
---

# Add a `nightly:sim` npm script

Needs a package.json edit (blocked while a claim holds package.json): add `"nightly:sim": "tsx tools/ci/nightly-sim.ts"`. Also have the sim run the real `nightly:diagnose` CLI and the 05:00 slot, and `collect-and-fix` end to end (it uses the pure `diagnose` today). Split from nightly-sim-followups.
