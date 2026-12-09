---
status: done
priority: low
added: 2026-12-08
---

# Long gate: --max-age-hours accepts 0x18, 1e2, " 12"

tools/ci/long-gate-verdict.ts parses the value with Number(). Require /^\d+(\.\d+)?$/ and keep the positive check.
