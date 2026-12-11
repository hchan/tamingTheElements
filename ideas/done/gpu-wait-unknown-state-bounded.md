---
status: done
priority: low
added: 2026-12-08
---

# gpu:wait and the raw client end on a persistently unknown job state

A job whose metadata has no `state` makes `ctl.py log` return "unknown": not in FINAL, not covered by the unreachable budget, so both poll loops ran forever. A non-numeric `offset` also became NaN and `--offset NaN` was sent. Fix: pure `nextOffset` (integer >= prev else prev), `KNOWN_STATES`, and exit 93 after 3 unrecognised polls in a row; both loops use the helpers.
