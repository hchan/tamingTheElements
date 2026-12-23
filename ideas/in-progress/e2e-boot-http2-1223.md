---
status: in-progress
added: 2026-12-23
size: M
priority: medium
sim: no
class: process
---

# Measure HTTP/2 for the e2e server (S5 variant)

Goal: serve e2e over HTTP/2 (TLS, throwaway self-signed cert generated at server start into a gitignored dir) and ship only if per-boot time drops at least 10% and e2e:smoke passes. Lever recorded in ideas/done/e2e-boot-prod-bundle-1223.md.
