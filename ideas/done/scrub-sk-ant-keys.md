---
status: done
added: 2026-11-28
---

# Scrub sk-ant keys from logs and artifacts

## Goal
Add a scrub step and a repo test that redact strings matching `sk-ant-*` from agent logs, nightly logs, status files and any committed artifact.

## Why
API keys must never land in logs or the repo; a pattern scrub is cheap insurance. The test must use synthetic keys, never real ones.

## Size
Small (scrub helper, wire into log writers, one test).

## Sim-blocked
no

## Shared files
tools/ci log writers. No package.json change.

## Shipped
2026-11-28: `redact()` (tools/ci/redact.ts) now hides `sk-ant-*` as `<api-key>`; wired into nightly.log tee, nightly status JSON, nightly-fix status JSON and the gate log; pinned in tests/repo/redact-pure.test.ts (fake key built at runtime).
