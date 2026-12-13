---
status: done
added: 2026-12-13
priority: medium
---

# Re-record the baker source pin after generators-reject-args

Commit 44113c1dd added unused CLI helpers `parseNoArgs` and `rejectArgs` to `tools/assets/bake-rig-args.ts`, which is hashed into the baker
source pin, so `tests/repo/bake-source-pin.test.ts` went red. The change is additive and behaviour-neutral (no existing function touched),
so it cannot alter baked pixels. Fix: `pnpm exec tsx tools/assets/bake-source-hash.ts --record`, no `BAKE_VERSION` bump, no re-bake
(precedent 8c6efeea7).
