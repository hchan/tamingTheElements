---
status: done
priority: low
added: 2026-12-14
sim: no
size: S
---

# repo-img-alt-guard

Goal: every el('img') / createElement('img') in src/ui and src/game/app sets .alt (all 3 do today: hero-panel, menu-showcase, objectives); guard against a future img with no alt.

Files: tests/repo/img-alt.test.ts

Test: source scan: each file containing el('img'...) must also contain an `.alt =` or setAttribute('alt'.

Acceptance: passes on main; matcher unit-checked on a sample missing alt.
