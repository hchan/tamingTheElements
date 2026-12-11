---
status: done
priority: low
added: 2026-12-08
---

# coord-state: validate the shape of slo-status.json

`sloText` (tools/ci/coord-state.ts) casts the parsed slo-status.json unchecked, so `[]`, `{}`, `{"at":"x"}` or `{"findings":null}` print `(ok, checked ?)`.
Require a plain object with a `findings` array whose entries have string `level` and `stage`; otherwise `UNREADABLE: slo-status.json has no findings array`.
Test: it.each cases in tests/repo/coord-state-unreadable.test.ts.
