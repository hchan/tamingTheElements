---
status: in-progress
added: 2026-12-15
priority: high
---
# nightly:diagnose says fine while nightly:status says NOT PUSHED (red night)

2026-12-15 ~16:00: after nightly:collect, nightly:status printed "NOT PUSHED: red night, nothing classified yet" (3 unrecorded specs, full e2e on d8d6dd8) while nightly:diagnose exit 0. Earlier ticks showed exit 20 for the same night.

Cause: diagnose never read nightly-status.json (the collected e2e result); it judged only nightly-{fix,push}-status.json plus the origin/main reflog. With no fix/push status yet, a red night was invisible before 05:00, and after the 02:00 slot any origin/main move (an older sha pushed) counted as "pushed tonight", so the verdict flipped with the clock and the reflog.

Fix: diagnose reads nightly-status.json; a red result with unrecorded failures that no fix/push status or origin move at/after its finishedAt covers is exit 20 (21 when marked). The marker now stores a signature (sha plus failing specs); a marker for different failures no longer suppresses the brief.
