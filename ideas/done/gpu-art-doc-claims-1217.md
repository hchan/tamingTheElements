---
status: done
added: 2026-12-17
priority: low
---

# Pin docs/GPU-ART.md script and path claims

docs/GPU-ART.md names `pnpm gpu:submit|status|list|cancel|log|fetch|wait`, `gpu:setup`, `pc:probe` and `.claude/rules/gpu-pc.md`. Checked by hand against package.json, tools/gpu-queue and the rule file: no drift found, so the doc is unchanged. `tests/repo/gpu-art-doc-claims.test.ts` now fails when a named script or path disappears (env vars were already pinned by `gpu-art-doc.test.ts`).
