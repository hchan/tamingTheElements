---
status: idea
added: 2026-12-16
sim: no
priority: low
---

# Remove per-spec e2e retries

`tests/e2e/signature-fx.spec.ts` and `tests/e2e/hit-feel-capture.spec.ts` set `test.describe.configure({ retries: 3 })`, which overrides the
global policy (`TTE_E2E_RETRIES`) and hides flakes. Goal: run both specs repeatedly on the PC, fix the flake causes, then remove the two
retries and the matching entries in the ALLOWLIST of `tests/repo/e2e-spec-retries.test.ts` (shrink-only).

Open: needs repeat PC runs of both specs to find flake causes before the retries and ALLOWLIST entries can go (audit 2026-12-16, e2e-remove-spec-retries-1216).
