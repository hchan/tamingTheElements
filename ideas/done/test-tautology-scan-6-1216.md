---
status: done
added: 2026-12-16
sim: no
priority: low
---

# Test tautology scan, pass 6

Scope: src/game tests (src/ui had no hit) not in passes 1 to 4 (pass 5 left no idea file), not mutation-probes. Lone `length > 0` checks replaced with content checks.

| file | fix |
|---|---|
| src/game/app/chat-emote-buttons-model.test.ts | label equals the emote chat text, not just non-empty |
| src/game/app/board-controller.test.ts | "N targets" in the line matches the cursor target count |
| src/game/app/board-probe.test.ts | the probed contest move is legal |
| src/game/app/input-display.test.ts | li runs are newest first with the right cmd and tick label |
| src/game/app/arcade-setup-tag.test.ts | tagIn events carry team 0 or 1 |
| src/game/app/lead-names.test.ts | names are trimmed and differ per slot |
| src/game/app/board-frame.test.ts | concede frame has at least one item per piece |
| src/game/app/arcade-setup.test.ts | arcade block is large enough for the meter index |

Proved red by mutation: emote label set to id, plural count off by one, cmd dataset off by one, second-slot fallback name changed (that one also fails an existing test). The other four are tightenings, not proved red.
