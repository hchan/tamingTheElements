---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---
# Stale "dark" comments, old number keys on unbound action boxes, and an uncapped merge runner log

## Goal
Make the comments and docs a colleague flagged match the code, and keep `~/claudetmp/mq-runner.log` from growing forever.

## Files
`src/core/flags.ts`, `src/core/sim/systems/arcade/{super,delayed-hyper}.ts` (comments only), `src/game/app/touch-controls.ts`,
`tools/ci/check-builder.ts`, `tools/ci/launchd/{trim-log,tte-run}.sh`, `tools/ci/mq-runner.ts`, `tools/ci/mq-wait-pure.ts`,
`tools/ci/mq-add.ts`, `docs/design/delayed-hyper.md`, `docs/TESTING.md`, `docs/REPO-MAP.md`.

## Outcome
- Comments that called live features dark are corrected (no code, SIM_VERSION, golden or baseline change). The delayed-hyper doc's
  cost (1 bar per link) already matched the code; its "dark" claims did not (`tests/repo/delayed-hyper-doc.test.ts`).
- Touch buttons: the fallback digits for an unbound action were the pre-remap row and reached the screen; an unbound action now
  shows no key (`src/game/app/touch-controls.test.ts`).
- The check-builder header and pass line no longer say the merger always runs `gate:fast`.
- `mq-runner.log` is capped by the same trim as the job logs, moved to `tools/ci/launchd/trim-log.sh`: over 20 MB it keeps the
  last 1 MB, only between merges; `mq-add --wait` survives a cut (`tests/repo/trim-log.test.ts`, `tests/repo/mq-runner.test.ts`).
- Limits: results older than the kept 1 MB drop out of `--status`, the requeue warning and the unqueued-branches failed count; a
  one-line append (`mq-drop`, the mq-add KILLED note) in the milliseconds of a cut can be lost. The running runner picks the cap
  up only after a restart (`sh tools/ci/mq-runner-stop.sh`; launchd starts it again).
