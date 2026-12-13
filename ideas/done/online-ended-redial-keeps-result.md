---
status: done
added: 2026-12-13
priority: medium
---

# Online quick match: a redial or duplicate MATCH_START keeps the result screen

Two bugs after a quick match ends. A: `reconnectAction` returned `lost` in state `ended`, so a socket redial with a non-resumed WELCOME ran
`failWith({kind:'network'})` and replaced the result. It now returns `none`. B: the `match` case called `rematch.matchStart()` for every
MATCH_START, so a resumed or duplicate one in `ended` blanked the end line and killed Play again. It now calls it only for a new match
(`!e.resumed && e.matchId !== current.matchId`). Tests: online-quick-logic.test.ts, online-quick-rematch.dom.test.ts.
