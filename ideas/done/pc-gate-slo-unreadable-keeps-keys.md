---
status: done
priority: low
added: 2026-12-08
sim: no
size: S
---

# pc-gate emitSloBreaches: unreadable slo-status.json keeps sloKeys

`emitSloBreaches` treats every read or parse failure as "no findings", so `sloKeys` is wiped and the next readable tick re-appends the same `SLO BREACH` lines. Fix: missing file keeps current behaviour; unreadable, unparsable or no `findings` array returns early without touching `sloKeys`.
