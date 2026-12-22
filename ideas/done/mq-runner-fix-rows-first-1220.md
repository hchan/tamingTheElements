---
status: done
class: process
added: 2026-12-20
priority: high
---

# mq runner picks --fix rows first

A `merge:queue --fix` row queued via `mq-add.sh --fix` starved for hours behind non-fix rows (FIFO head, rc=13 retry on the freeze).

## Outcome

The runner already lives in the repo (`tools/ci/mq-runner.ts`; the `--fix` flag is a third tab field, parsed by `parseQueueLine`). `nextRow` in
`tools/ci/mq-runner-pure.ts` only preferred a fix row while frozen; unfrozen it took line 1. It now returns the first `--fix` row anywhere in the
queue, else the head (unfrozen) or nothing (frozen). Test: `tests/repo/mq-runner-fix-rows-first.test.ts` (fails on old main: unfrozen returned `a`);
two older nextRow assertions were updated.
