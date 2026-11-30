---
status: done
merge: dfc48aad5
added: 2026-11-29
---

# Record the known flakes in known-red.json

Goal: add the flaky or P2 reds to `tools/ci/known-red.json` so the nightly stops going red on them: responsive.spec.ts (menu, help, garrison and battle fit the viewport), roster24-shot.spec.ts (ouroth wyrm-coil cast shots), tour-tile-name-size.spec.ts, and the picker/help/keyboard/hero-unselect/status-ring specs, each only after a repeat run shows flaky or an owner-noted P2.
Files: tools/ci/known-red.json (shared; one builder). Same commit files two follow-up ideas: earth idle halo, bench chip size / `+15%` label.
Tests: the known-red repo test; `pnpm nightly:status` lists them as known.
Acceptance: next nightly status shows 0 of these as unrecorded.
