---
status: done
added: 2026-12-13
priority: medium
---

# REPO-MAP KO and cut-in clauses drifted from the code

Line 17 of `docs/REPO-MAP.md` still said the KO stills were parked and not wired, that the nine original cut-ins were not drawn until `cutin-gate.ts` listed them, and that Umbrel and Nykra had no KO art. In code, `src/game/fx/ko-still.ts` draws the KO stills on the Versus result (sixteen heroes, Umbrel, Nykra and Abyssor included), `ORIGINAL_CUTIN_HEROES` lists nine heroes, and only Fiara has no KO png. The row is corrected and `tests/repo/repo-map-art-wiring.test.ts` pins the three claims.
