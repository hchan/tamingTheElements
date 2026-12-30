---
date: 2026-12-30
report: "Online, Play again as the link dropped could open a hero pick with nobody on the other side instead of searching"
cause: "The service replayed the old match on resume and the client took it for a new one ([idea](../../ideas/done/online-lost-search-replays-old-match-1230.md))"
test: "src/game/app/online-again-lost-join.dom.test.ts"
screenshot: "none"
---

Found by seeded random orderings of the result screen (not owner-reported); the table in docs/QA-REGRESSIONS.md is generated from these files.
