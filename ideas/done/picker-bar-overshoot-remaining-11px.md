---
status: done
added: 2026-11-30
sim: no
size: S
---

# picker-bar partner slot: remaining ~11 px overshoot at 1280x720

2c0ed2686 saved about 22 of 33 px. Find the rest (padding, gaps, line-height, margins) and cut it inside the laptop-height rule only. CSS only; UNVERIFIED without e2e (PC down).

Result: heading 1.7em to 1.4em and margins 0.15em to 0.05em in the laptop rule. Measured at 1280x720 (headless): partner bottom 645 to 627, bar top 632 (13 px overshoot gone, 5 px spare). UNVERIFIED by picker-bar.spec.ts:87 (PC down).
