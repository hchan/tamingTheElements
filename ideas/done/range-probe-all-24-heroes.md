---
status: done
added: 2026-11-28
priority: low
sim: no
size: S
---

# range-probe-all-24-heroes

**Goal:** Extend `range:probe` to all 24 heroes.

**Why:** It covers a subset, so ranged-at-melee-range findings are unverified for the rest.

**Acceptance:** Probe output has one row per hero (24); a test pins the count against the roster.

**Shipped:** `range:probe` now runs all 24 non-void heroes (`PROBE_RACES` = `FULL_RACES`), with a test pinning 24 rows.

## Findings (measurement, 2026-11-28)

Run: `pnpm range:probe --seeds 2` (about 69 s, 276 pairings x 2 seeds, scripted AI level 3). `tests/repo/sim-tools-pure.test.ts` pins 24 probe rows and 24 kit rows against the roster.

Share of each hero's ranged-kind hits landing under 120 px centre to centre (ranged at melee range):
- Pure ranged heroes: 32-69 %. Lowest: rokcore 32, morblass 41, sindarosa 43; highest: hyalia 69, ishimi 65, umbrel 65, fiara 63.
- Newer ranged heroes: quarrak 52, hyalia 69, glimmaw 65 (85 % of its hits are ranged), zephra 51, umbrel 65, kindrel 93 (38 % of hits ranged), abyssor 69 (26 % ranged), ouroth 31 (3 % ranged).
- Median hit distance (p50): pure ranged heroes 83-219 px (quarrak 135, hyalia 83, zephra 110, umbrel 101, glimmaw 88); melee heroes 50-79 px.
- Outliers: kindrel (p50 55, 93 % of ranged hits under 120 px) and glimmaw/hyalia/ishimi (p50 83-92) fight at melee range like the legacy ranged heroes. Hits beyond 640 px stay under 1 % for every hero.
