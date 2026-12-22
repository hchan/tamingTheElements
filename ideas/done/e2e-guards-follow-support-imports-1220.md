---
title: e2e repo guards follow support-helper imports
status: done
priority: medium
added: 2026-12-20
class: process
---

`tests/repo/e2e-shot-timeout.test.ts` reads only the spec file, so a spec whose `test.setTimeout` lives in a `tests/e2e/support/*` helper is flagged red (stage-hazards split, 2026-12-20, check:pc job raw-20261221-022812). The page-error ratchet already follows support imports (`specCovered` in tests/repo/e2e-page-errors.test.ts). Share one helper (spec source plus its support imports) and use it in both guards, with a planted test for a timeout found only in a helper.

## Outcome

Both guards now read the spec plus its tests/e2e/support imports through tests/repo/helpers/spec-support-sources.ts; planted helper-only timeout case in tests/repo/e2e-shot-timeout.test.ts.
