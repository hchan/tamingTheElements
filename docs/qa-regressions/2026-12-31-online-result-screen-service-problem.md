---
date: 2026-12-31
report: "Online: after a match, a dropped link or a quick Play again could replace the result or the search with 'The online service had a problem'"
cause: "The client still sent the old match's RESULT after a redial that did not resume, and its last HASH after the queue frame ([idea](../../ideas/done/online-result-card-match-frames-after-leave-1231.md))"
test: "src/game/app/online-result-lost-ack.dom.test.ts, src/game/app/online-late-hash.dom.test.ts"
screenshot: "none"
---
Two defects found by a probe (not owner-reported); the table in docs/QA-REGRESSIONS.md is generated from these files.
