---
status: done
added: 2026-12-10
---

# Board frame concede

Parent: [archon-board-layer](../brainstorm/archon-board-layer.md), slice D. Backspace or pad button 8 now sends a `concede` controller action: the side to move loses, `winner` is the other side and the run ends (recorded as `endedBy: 'wipe'`, because src/core has no concede reason and was left untouched). The announcer line is the new `concede` event ("Player one concedes, player two wins."). A concede on an already ended run does nothing. Tests in `board-frame.test.ts` and `board-lines.test.ts`.
