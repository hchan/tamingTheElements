---
status: done
priority: low
added: 2026-12-08
sim: no
size: S
---

# Guard against lax Number() parsing of argv and env in tools/ci

A repo test scans non-test tools/ci sources for `Number(argv[`, `Number(process.env`, `parseInt(process.env` so the strict-digits fixes stay fixed. A short named allowlist (each entry with a reason) covers the remaining sites.
