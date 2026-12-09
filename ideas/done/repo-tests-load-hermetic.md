---
status: done
priority: medium
added: 2026-12-09
---

# Repo tests that failed under machine load are hermetic

Three tests failed in whole-repo runs at load 30-58 (coord-state "pushed" nightly line, pool-queue-depth "Stop hook silent at cap", red-notices "ack hides it") and passed alone.

Causes found:
- `showCoord` defaults its unfinished-builders block to `unfinishedText`, which runs a status check in every real linked worktree of the enclosing repo (a scratch fixture inside the repo resolves to it); one `showCoord` call took minutes under load and hit the 240 s test timeout. It also defaulted to the real flake ledger. Tests now go through a `show` wrapper that passes a stub `unfinished` and a fixture ledger.
- The Stop hook runs `tsx ... --at-cap` under `perl alarm 5`; under load tsx start-up exceeds 5 s, the alarm kill reads as "not at cap" and the hook prints an order. The test now runs a scratch copy of the hook whose tsx stub ignores SIGALRM and then runs the real tsx.

No production change. Whole files pass at load 66 in about 5 s (was 810 s).
