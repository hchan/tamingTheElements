---
date: 2026-12-29
report: "In team fights the Cleanse effect could stay on the spot of a hero who had just tagged out or been knocked out"
cause: "The Cleanse view drew at the caster's position without checking the benched or dead flag"
test: "`src/game/fx/cleanse-view.test.ts`"
screenshot: "none"
---

Found by a seeded team-fight probe (not owner-reported).
