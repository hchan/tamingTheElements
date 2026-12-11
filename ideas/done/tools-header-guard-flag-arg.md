---
status: done
added: 2026-12-08
sim: no
size: S
---

# Header guard for all tools dirs, shared flagValue helper

Extend tests/repo/tools-ci-headers.test.ts beyond tools/ci; extract the duplicated `arg(argv, name)` of run-ledger-verify.ts and builder-result.ts into tools/ci/flag-arg.ts (`flagValue`).
