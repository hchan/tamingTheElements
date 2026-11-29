---
status: done
added: 2026-11-29
---

# Known-red records for the 2026-11-28 nightly reds

Brief: record the three nightly reds that might still fail on main. Each was re-run once through the router on 2026-11-29.

- `responsive.spec.ts` "menu, help, garrison and battle fit the viewport": still red, 8 of 8 viewports (PC job 20261129-083534-full-610572). Cause: `expect(links.length).toBe(6)` at responsive.spec.ts:126 but `HELP_LINKS` in src/ui/screens/help.ts now has 7 entries (About added). The spec constant is stale; fix by reading the count or setting 7. Recorded in `tools/ci/known-red.json` as P1, open. Not fixed here (record-only brief). The 1280x720 @smoke canvas case failed with "page closed" in the same run: collateral of full-lane load, not recorded.
- `roster24-shot.spec.ts` "ouroth wyrm-coil: cast shots, no page errors": green, 30 of 30 (PC job 20261129-084844-short-8b3cf9). Not recorded (the existing entry is already `fixed`).
- `tour-tile-name-size.spec.ts` "tour tile names are 16 px and not clipped at 1280x720": green, 2 of 2 (PC job 20261129-090114-full-544f75). Not recorded.
