---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# asset-bake-cli-unknown-flags

assets:bake and assets:sheets decided read-only mode with `argv.includes('--check')` and ignored other flags, so `--chek` ran a real bake that rewrites tracked sheets and the manifest. bake-staged dropped unknown `--x` flags before counting positionals.

Fix: `parseCheckOnlyArgs` (tools/assets/bake-rig-args.ts, in the baker pin family) accepts only `--check`; the entry points print usage and exit 2 before any work; `parseBakeStagedArgs` returns null for any flag other than `--check`. Test: tests/repo/asset-cli-args.test.ts (tools/assets/*.test.ts is not in any vitest project).
