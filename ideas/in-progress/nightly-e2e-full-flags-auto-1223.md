---
status: in-progress
priority: high
class: chore
added: 2026-12-23
---
# Nightly e2e: derive the *_FULL flags by scanning tests/e2e

The hand list E2E_FULL_FLAGS made every rotation branch edit one shared file. Derive the flags by scanning tests/e2e (specs and support) when tierSpecEnv('rest') runs.
