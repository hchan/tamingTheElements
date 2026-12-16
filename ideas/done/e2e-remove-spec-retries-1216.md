---
status: done
added: 2026-12-16
sim: no
priority: low
---

# Remove per-spec e2e retries (audit, 1216)

Audited tests/e2e: only signature-fx and hit-feel-capture still set per-spec retries; both are allowlisted and removing them needs repeat PC runs
(not allowed in this WP). No spec change and no allowlist change. The remaining work stays in ideas/brainstorm/e2e-remove-spec-retries.md.
