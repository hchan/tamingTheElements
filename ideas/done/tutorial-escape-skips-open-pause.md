---
status: done
priority: low
sim: no
size: S
added: 2026-12-08
---

# Tutorial Escape skips an open pause dialog

`leaveOnEscape` (src/ui/screens/tutorial-overlay.ts) left the lesson on any Escape, even while the pause dialog was open (where Escape
should resume). It now ignores Escape when the event is defaultPrevented, a key repeat, or the pause backdrop is shown
(`isPauseDialogOpen` in src/game/a11y/pause-dialog.ts, passed from src/game/app/tutorial.ts).
