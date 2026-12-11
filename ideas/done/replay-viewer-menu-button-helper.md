---
status: done
added: 2026-12-08
sim: no
size: S
---

# Replay viewer menuButton helper

`src/game/app/replay-viewer.ts` repeats `el('button', 'menuButton', label)` at six sites. Add a file-local `menuButton(label)` helper (no `type` set inside) and use it at each site. The `<a>` Back link stays as is.

Acceptance: `grep -c "el('button', 'menuButton'"` on the file is 1; tests unchanged and green.
