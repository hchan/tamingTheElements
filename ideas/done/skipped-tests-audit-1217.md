---
status: done
added: 2026-12-17
priority: low
---

# Skipped tests audit (skipped-tests-audit-1217)

Scope: `it|test|describe .skip|.todo|xit|xdescribe` in src/**/*.test.ts, tests/repo, tests/sim, tests/lint (not e2e; `it.fails` stays). No `.todo`, `xit` or `xdescribe` exists. Conditional `skipIf` counted too.

| file:line | reason | action |
|---|---|---|
| tests/oracle/oracle-absent.test.ts:6 | unconditional `it.skip` placeholder when `.oracle/` is not restored; reason in title, allowlisted in no-focused-tests | none |
| src/core/sim/systems/arcade/roll-cross.test.ts:30,40 | `skipIf(!ROLL_ENABLED)`; roll shipped OFF (NO-GO) | had no reason; added `// skip reason:` comment |
| tests/repo/assets-manifest.test.ts:14 | `skipIf(!oracleAvailable())`, commented | none |
| tests/repo/build-assets-redrawn.test.ts:22 | oracle absent | none (reason is obvious from `oracleAvailable`) |
| tests/repo/cine-scripts-a.test.ts:16, cine-scripts-b.test.ts:20,26 | oracle absent, commented | none |
| tests/repo/gpu-ctl-py.test.ts:12 | `describe.skipIf(!hasPython)`, commented | none |
| tests/repo/hero-sd.test.ts:82 | skipped while no gen.json committed, commented | none |

Other grep hits (`r.skip()` cinematic runner, `test.skip` text inside nightly-fix fixtures, no-focused-tests strings) are not test skips. Nothing was re-enabled: roll-cross still depends on ROLL_ENABLED false.
