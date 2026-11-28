---
status: done
added: 2026-11-27
shipped: script and tests on main as idea-h11 (tools/ci/push-nudge.ts, tests/repo/push-nudge.test.ts): fetches origin/main, prints one line only when local main is ahead and origin is not; never pushes. Remaining wiring is not in this idea: a package.json script entry and the 09:00 cron/coordinator prompt (owner or coordinator, shared files).
---

# 09:00 owner check: main not pushed

- Goal: If origin/main has not advanced since the 02:00 job, tell the owner to type /push-to-main-and-deploy-if-green.
- Next step: Add a 09:00 cron check (git fetch; compare origin/main with local main and last push time) that prints or notifies that one line only when behind; never pushes itself.
- Files likely touched: tools/coord/push-nudge.ts (new) or a cron prompt in the coordinator loop, tests for the comparison, docs/OPTIMISTIC-CI.md
- Size: S
- Sim-blocked: no
- Shared files: package.json, .claude/rules/coordinator-loop.md
