---
status: done
sim: no
size: S
added: 2026-12-08
---

# online-measure CLI arg errors test

`tools/online-measure.ts` `main(argv)` returns 2 on bad input before any match runs. Pin it in `tests/repo/online-measure-args.test.ts`: bad `--profile`, non-numeric `--latency`, negative `--dup`, unknown flag.
