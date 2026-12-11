---
status: done
priority: low
sim: no
size: S
added: 2026-12-08
---

# --n=5 equals form in e2e-runs and pc-greens

`argv.includes('--n')` is false for `--n=5`, so the equals form silently gave DEFAULT_N rows although `flagValue` accepts it. Use `flagValue(argv, '--n')`; default only when the flag is absent; a bare trailing `--n` and bad values stay a usage error (exit 2). Test: tests/repo/n-flag-equals.test.ts.
