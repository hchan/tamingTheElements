---
status: done
added: 2026-11-30
sim: no
size: small
---

# builder-result.ts records why the gate was skipped

`tools/ci/builder-result.ts` should record whether the gate was skipped by instruction or by cpu fallback, so the coordinator can tell an accepted skip from a "NOT a full gate:commit" that needs a full run before merge.
