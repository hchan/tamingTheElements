---
date: 2026-12-30
report: "After a team fight the result cards and art showed the hero picked first, not the one who finished it"
cause: "The result view read the picked leads from the setup, which a Tag or a knockout does not change (idea [team-result-cards-name-the-finishers-1230](../../ideas/done/team-result-cards-name-the-finishers-1230.md))"
test: "`src/game/app/arcade-results-team-cards.dom.test.ts`"
screenshot: "none"
---

Found by a DOM test on a real 3v3 match (not owner-reported).
