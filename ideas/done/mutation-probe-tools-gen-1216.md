---
status: done
added: 2026-12-16
sim: no
priority: low
---
# Mutation probe: more tools/ci helpers (mutation-probe-tools-gen-1216)

Flipped conditions in lint-targets, gate-fast-log, infra-failure, risk-paths and gate-red (not covered by earlier probe files), ran each sibling test. Survivors got cases in `tests/repo/tools-misc-6-mutation-probes.test.ts`; each then fails against its mutation. Sources reverted with `git checkout --`.

| Module | Mutation | Sibling test | Case added |
|---|---|---|---|
| lint-targets | drop `^` anchor of eslint.config / package.json | green | yes |
| gate-fast-log | other gate with explicit path returns undefined | green | yes |
| gate-fast-log | trailing-newline collapse `\n*` to `\n?` | green | yes |
| infra-failure | tail window 40 to 41 lines | green | yes |
| risk-paths | drop `./` strip, `replays`, workspace, depcruise rules | green | yes |
| gate-red | default cap 20 to 21; `.mts`/`.cts` extension | green | yes |
