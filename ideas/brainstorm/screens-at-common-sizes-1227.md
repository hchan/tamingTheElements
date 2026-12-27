---
status: idea
added: 2026-12-27
priority: medium
size: S
sim: no
class: visual
---

# screens-at-common-sizes-1227

Goal: menus and result screens have mostly been judged at 1280x720. Look at what a player sees at the common desktop sizes
1366x768 and 1920x1080 and fix what a player would notice: cut or overlapping text, a main button off screen, a panel that looks
lost or lopsided, needless scrolling, unreadable text. 1280x720 must not get worse. Finding nothing wrong is a valid result.

Screens: main menu; World Tour hero pick, map and stage card; versus splash; Versus pick (1v1, 2v2, 3v3; against the computer and
two players); match result (win, loss, draw, 3v3); Online lobby start page; Settings; Help; pause menu. High contrast and reduced
motion: match result and stage card at 1366x768 only.

Out of scope (changed on another branch): the World Tour game-over, Challenges and Bonus Stage cards and the 3v3 pick stack height.

## Files

- `ideas/brainstorm/screens-at-common-sizes-1227.md`

## Acceptance

Each screen listed with its result at both sizes; each fix has a test that fails without it.
