---
status: done
added: 2026-12-01
sim: no
size: S
---
# check:builder --pc-only exits 0 after a silent Mac cpu-fallback

On 2026-12-01 `pnpm check:builder --pc-only` exited 0 after only a Mac cpu-fallback pass (no PC line in the log; last line
"NOT a full gate:commit: cpu-fallback pass only"). Cause: tools/ci/cpu-slot.ts, on a slot wait timeout, replaces the whole
wrapped command with tools/ci/cpu-fallback.ts, so check-builder.ts never sees `--pc-only`. A silent check is a red.

Fix: when the wrapped command has `--pc-only`, skip the fallback, print one RED line ("pc-only requested but ran cpu-fallback: ...")
and exit 94. Without the flag, unchanged.

Test (tests/repo/cpu-slot-pc-only.test.ts): pcOnlyFallbackRed is non-null only for `--pc-only` commands; the cpu-slot CLI with a
zero slot wait and `--pc-only` exits 94 with the RED line; without the flag the fallback still runs.
