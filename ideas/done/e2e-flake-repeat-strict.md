---
status: done
priority: low
added: 2026-12-08
sim: no
size: S
---

# e2e-flake --repeat strict digits

`parseArgs` in tools/ci/e2e-flake.ts used `Number(v)`, so `1e3`, `0x10`, ` 3` passed. Require /^\d+$/ and >= 1; accept `--repeat=N`.
