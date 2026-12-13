---
status: done
added: 2026-12-13
priority: low
---

# ci-lax-guard-process-argv

Extended LAX_PATTERNS in tests/repo/ci-lax-number-parse-guard.test.ts to catch Number(process.argv[..]), parseInt/parseFloat of argv or env, and unary + on argv.
