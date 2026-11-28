---
status: idea
added: 2026-11-28
priority: low
sim: no
size: S
---

# rematch-machine-wire

**Goal:** Wire the rematch state machine once the backend frame exists.

**Why:** The state machine is not connected; blocked on the backend frame.

**Acceptance:** Client sends and handles the rematch frame; test with a fake transport covers offer, accept, decline and timeout.
