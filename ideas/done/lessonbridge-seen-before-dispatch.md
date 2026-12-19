---
status: done
added: 2026-12-17
priority: low
---

# lessonBridge marks events seen before dispatch

Goal: in src/game/fx/sim-event-bridge.ts, `lessonBridge` adds an event to the seen set BEFORE the host `dispatchEvent` check; with no host dispatcher the event is marked seen and dropped for good, so a later dispatcher never receives it. Found by the mutation audit.
Proposal: mark seen only after a successful dispatch, or document it as intended.
Acceptance: a test pins the chosen behaviour (late dispatcher receives the event, or the drop is documented). Not a sim change.
