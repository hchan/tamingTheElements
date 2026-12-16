---
status: done
added: 2026-12-16
priority: medium
sim: no
---

# Mutation probe of app and input helper tests

Method as in mutation-probe-hud-status-guide-1216: one hand mutation per run (perl replace, reverted by `git checkout`), only the module's
test file run (non-zero test count checked). 21 mutations in 5 modules; new cases proved red with the mutation and green without.

| module | mutation | before | test added |
| --- | --- | --- | --- |
| input/stick-flick | x `>` to `>=`; `abs(x)` to `x`; `armed = true` to false; `\|\|` to `&&` | red x4 | |
| input/stick-flick | y `>` to `>=` | green | y exactly at the deadzone does not fire |
| input/stick-flick | `abs(y)` to `y` | green | y -0.9 fires |
| input/stick-flick | default deadzone 0.4 to 0.5 | green | default deadzone fires at 0.45, custom 0.5 does not |
| app/board-held | drop `has` guard; drop up delete; blur not clearing pressed; blur not clearing held | red x4 | |
| app/replay-ghost | ghostSource side index swapped | red | |
| app/replay-ghost | ghostAgent p1 index forced to 1 | green | agent form of p1 replays p1 |
| app/replay-ghost | agent id `ghost-${side}` to `ghost` | green | agent ids pinned |
| app/daily-best-line | `best ?` negated; drop recordDailyResult | red x2 | |
| app/online-chat-report | `!l.own` flipped; empty check; lines list; matchId | red x4 | |
| app/online-chat-report | `storage === undefined` early return removed | green | none: equivalent (tryAppendChatReport on undefined also yields nostorage) |
