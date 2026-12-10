---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# Stage music: skip notes already past after a stall

After a long stall (hidden tab) the audio clock runs on while the update loop stops; on resume `tick()` scheduled seconds of notes at once with past start times (node burst, cut-off notes). Fix: skip notes whose end time is at or before `ctx.currentTime`; `playedMs` still advances.
