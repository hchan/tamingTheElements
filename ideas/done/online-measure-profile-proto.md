---
status: done
priority: low
added: 2026-12-13
---
# online-measure profile proto

Goal: `--profile toString|constructor|__proto__` exits 2 with `unknown --profile ...`, not a later `bad --latency`. Fix: `Object.hasOwn(PROFILES, ...)` in tools/online-measure.ts; tests in tests/repo/online-measure-args.test.ts.
