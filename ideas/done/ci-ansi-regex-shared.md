---
status: done
added: 2026-12-15
priority: medium
---
# ci-ansi-regex-shared

Four tools/ci modules each declared `const ANSI = /\u001b\[[0-9;]*m/g` with an eslint-disable. Replace with the single exported `stripAnsi` from tools/ci/e2e-report.ts; ratchet in tests/repo/ci-ansi-regex-shared.test.ts.
