---
status: done
added: 2026-12-08
sim: no
size: S
---

# run-net args test

`tools/sim/run-net.ts` (`pnpm sim:net`) exports `main(argv)` with strict `parseArgs` and a `num()` guard, but no test covers it.
Add `tests/repo/run-net-args.test.ts`: negative and non-numeric values return 2 with `bad --<k>` and a usage line; unknown flag returns 2;
a short lossless `--json` run returns 0 with `hashesEqual` true and `desync` null.
