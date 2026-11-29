---
status: done
added: 2026-11-29
---

# pool:check treats `Sim-blocked: yes` ideas as sim

`pool:check <slug> --sim no --claim` returned 0 for ideas whose file says `Sim-blocked: yes` (e.g. element-gems-g1) unless the sim hold was on.

Done: `ideaGate` refuses (exit 14, existing sim-blocked code) a `--sim no` claim on a Sim-blocked idea; `--sim yes` goes through the normal sim lock and hold rules. `classifyIdea` (`--next`) tags such ideas `[sim]`. `isSimBlocked` now lives in `tools/ci/pool-check-next.ts` and is re-exported by `pool-check.ts`. Unit tests use fixture text (tests/repo/pool-check.test.ts).
