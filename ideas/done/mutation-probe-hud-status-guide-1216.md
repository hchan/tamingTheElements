---
status: done
added: 2026-12-16
priority: medium
sim: no
---

# Mutation probe of status-icons and guide-data tests

Method as in mutation-probe-hud-ui-1216: one hand mutation per run (perl replace in scratch, reverted by `git checkout`), only the module's
test file run. 15 mutations in status-icons, 17 in guide-data (help-guide not probed). New cases are in status-icons.test.ts and
guide-data.test.ts, each proved red with the mutation and green without.

| module | mutation | before | test added |
| --- | --- | --- | --- |
| status-icons | expired `<=` to `<`; rank hostile 1:2 swapped; `rootImmuneLeft > 0` to `>= 0`; drop `!stunned` on SAFE; countered text; cap-1 to cap-2; `> cap` to `>= cap`; elem `>` to `>=`; HALF/IMMUNE swap; max 8 to 9; weather/elem rank | red x11 | |
| status-icons | Eclipse word test `weather === 5` to `=== 4` | green | Gale reads GALE, Eclipse reads ECLIP |
| status-icons | perRow fit drops `+ gap` | green | scale 1.49: four chips wrap after three |
| status-icons | `stunTotal > 0` to `>= 0` | green | none: equivalent (0 total gives Infinity, clamped to 1) |
| status-icons | fitChipFont `width <= avail` to `<` | green | none: equivalent (equal width returns px either way) |
| guide-data | multText rounding, trap kind index, summons `&&`, key filter, Guard hold, Tag key order, WEATHER_PM divisor | red x7 | |
| guide-data | `'unbound'` text | green | dash bound to nothing reads unbound |
| guide-data | Super cost `/ METER_BAR` to `/ 2` | green | Super cooldown reads "1 meter bar" |
| guide-data | Weather ` lockout` suffix | green | cooldown ends in lockout |
| guide-data | counter null check; `1 / up`; WEATHER_EXTRA; WEATHER_NAMES | green x4 | names, extras and counter text pinned |
| guide-data | ELEMENTAL_KIND fire/water swap | green | card name matches its element's table row |
| guide-data | FROZEN and SAFE hostile flags | green x2 | hostile flag pinned |
| guide-data | gemCards `powers === undefined` branch | green | none: equivalent (every element has gem powers) |
