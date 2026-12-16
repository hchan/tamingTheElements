---
status: done
added: 2026-12-16
priority: medium
sim: no
---

# Mutation probe of scene helper tests

Method as in mutation-probe-hud-status-guide-1216: one hand mutation per run (perl replace, reverted by `git checkout`), only the module's
test file run (non-zero test count checked). 32 mutations in 4 modules (swap-feedback imports Phaser as a type only); new cases proved red with the mutation and green without.

| module | mutation | before | test added |
| --- | --- | --- | --- |
| scenes/arena-match-end | END_DELAY_MS 1200 to 1300; status `===` flipped; `!over &&` to `over === undefined \|\|`; `-` to `+` STAGE_FADE_MS; stageFade negated | red x5 | |
| scenes/arena-pause | drop `online` guard; drop releaseAll; dialog open/close swapped | red x3 | |
| scenes/scene-wipe | WIPE_MS 210; `!(ms > 0)` changed; fadeOut / fadeIn colour args | red x4 | |
| scenes/scene-wipe | WIPE_MAX_MS 250 to 260 | green | cap pinned at 250 (constant and exact value) |
| scenes/scene-wipe | STAGE_FADE_MS 350 to 360 | green | none: tuning constant, test pins the 300-400 range by design |
| scenes/arena-online-step | side swap; pacing guard dropped; forfeit dropped; stepped flag; onStatus dropped; playOnce dropped | red x6 | |
| scenes/swap-feedback | clearOnTagIn no longer resets pending | red | |
| scenes/swap-feedback | frozen press always re-arms pending | green | second hit-stop press does not re-arm |
| scenes/swap-feedback | input delay dropped from busy grace | green | online input delay waits extra ticks |
| scenes/swap-feedback | busy check no longer resets pending | green | busy line fires once |
| scenes/swap-feedback | default side 0 to 1 | green | action bar read for side 0 default and side 1 |
| scenes/swap-feedback | noteAction elemental flag flipped | green | Super press with a bench-heal chord state still refuses |
| scenes/swap-feedback | announce `transient` / `important` flipped; no say/refuse coverage | green | Super refusal shows, announces, sounds |
| scenes/swap-feedback | drop `\|\| arcade.frozen` in noteAction | green | none: equivalent (actionRefusal checks frozen too); a hit-stop test added anyway |
