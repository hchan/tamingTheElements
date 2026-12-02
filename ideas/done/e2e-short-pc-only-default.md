---
status: done
added: 2026-12-02
---

# Short e2e is PC-only by default

## Problem

Short e2e runs (<= 150 tests) could fall back to the Mac when the PC was busy or down and the policy said `mac`. The owner decided (2026-12-01) they follow the gate and the full e2e: PC only, queue and wait, never the Mac.

## Proposed fix

`tools/ci/e2e-route.ts` computes `pcOnly` as true unless the coordinator sets `TTE_ALLOW_MAC_E2E=1` (the sole override); `--pc-only` and `TTE_E2E_PC_ONLY=1` stay valid. The `e2e:short` route in `tools/ci/offload-routes.json` is placement `pc` with no fallback. CLAUDE.md and docs/TESTING.md updated.

## Test

`tests/repo/e2e-route-short-pc-only-default.test.ts` (busy and down PC with a `mac` policy never reach the Mac; the override still does). Older Mac-path tests set `TTE_ALLOW_MAC_E2E=1`.
