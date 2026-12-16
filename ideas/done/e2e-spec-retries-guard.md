---
status: done
added: 2026-12-16
sim: no
priority: medium
---

# Ratchet per-spec e2e retries

New `tests/repo/e2e-spec-retries.test.ts` fails when a spec outside its shrink-only allowlist sets `retries` in `test.describe.configure` or
`test.use`, or when an allowlist entry is stale. Allowlisted today: signature-fx and hit-feel-capture (see `e2e-remove-spec-retries`).
