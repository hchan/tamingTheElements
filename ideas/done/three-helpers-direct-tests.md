---
status: done
added: 2026-12-16
priority: medium
---

# Direct tests for heroReleased, gemElementOfStage, actionKeyOrUnbound, tryAppendChatReport

Exported pure helpers no test named. One `it` each in cutin-gate.test.ts, gem-taken-view.test.ts, bindings.test.ts; three cases for tryAppendChatReport in chat-report.test.ts (true and readable, false when setItem throws, true on a full log with the oldest dropped).

Shipped in commit f0a35b247.
