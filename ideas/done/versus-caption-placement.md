---
status: in-progress
added: 2026-12-15
sim: no
size: S
priority: medium
---

# Versus caption placement

On the Versus pick screen the Daily result caption sat between the Daily Challenge and Survival buttons and could be read as Survival's. Each button and its caption now share a `.vsActionGroup` column wrapper, so the caption is attached to its own button; aria-describedby links are unchanged. A dom test pins the grouping.
