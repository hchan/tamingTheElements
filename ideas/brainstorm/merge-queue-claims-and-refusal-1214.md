---
status: idea
added: 2026-12-14
priority: low
---

# Merge-queue claim release, refusal reason, scout test path (from builder-process-gaps-1212 items 4-6)

- Release a merged branch's pool claims when its merge-queue row lands with rc=0, and find why `isMerged` missed `signature-slot3-morblass`; test that fails without it (tools/ci/merge-queue*, pool-check*).
- Print the refusal reason in the `mq: <branch> rc=19` result line (the reason is only in the runner log body today).
- `scout:check` flags a `test:` path no vitest project includes (only `src/**` and `tests/{repo,lint,sim}/**` run); scout prompts say tools are tested from tests/repo importing ../../tools/....
