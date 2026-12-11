---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# load:check --cap: strict decimals

`--cap abc`, `--cap 0`, `--cap -3` silently fell back to the core count and `--cap 0x10` read as 16. Plain positive decimals only; otherwise loadVerdict returns an error and the CLI exits 2. Test: tests/repo/load-check.test.ts.
