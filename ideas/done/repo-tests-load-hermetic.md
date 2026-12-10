---
status: done
priority: medium
added: 2026-12-09
---

# Repo tests that failed under machine load are hermetic

Three tests failed in whole-repo runs at load 30-58 (coord-state "pushed" nightly line, pool-queue-depth "Stop hook silent at cap", red-notices "ack hides it") and passed alone.

Causes (reproduced at load 66: coord-state took 810 s and hit the 240 s test timeout):
- `showCoord` defaults its unfinished-builders block to `unfinishedText`, which runs git calls in every real linked worktree of the enclosing repo (a scratch fixture inside the repo resolves to it). Minutes under load.
- The Stop hook ran `tsx ... --at-cap` under a fixed 5 s `perl alarm`; slow tsx start-up under load read as "not at cap".

Already fixed on main by parallel work (fbaa71624 red-notices stub, 2411d6a96 hook SLO isolation, 11f2d25c8 time-bound hook, coord-state `show` stub). Verified here: the three files pass 41/41 with 40 busy loops running (load 28-66). No production change from this brief.
