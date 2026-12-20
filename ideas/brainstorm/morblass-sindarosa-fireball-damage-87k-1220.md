---
status: idea
class: bug
added: 2026-12-19
priority: medium
sim: yes
---

# Morblass vs sindarosa logs 87,561 fireball damage per match

Found by the magic-retune planner: in the magic-off runs on SIM 169 and SIM 170, the morblass vs sindarosa pair logs 87,561 fireball damage per match, while every other pair is under 500. It repeats exactly and happens under production rules. Probably a damage-event double count or a stuck projectile; find it with a one-seed replay, add a failing-first test, and decide whether it changes goldens (state the reason if so).
