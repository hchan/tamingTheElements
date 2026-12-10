---
status: done
added: 2026-12-02
sim: no
size: S
---

# Builder agent rules: use $pipestatus (zsh), not PIPESTATUS[0]

## Problem

The builder rules in .claude/agents/wp-implementer.md (line 56) tell agents to take exit codes from `${PIPESTATUS[0]}`. The shell here is zsh, where that array is lower-case `$pipestatus` (1-indexed), so `${PIPESTATUS[0]}` expands to nothing and the exit code is lost. Builders have reported lost exit codes because of it.

## Proposed fix

Change the sentence to: use `set -o pipefail` or `${pipestatus[1]}` under zsh (`PIPESTATUS[0]` only in bash), and fix any other agent file that repeats the rule (git grep PIPESTATUS .claude; tools/ci/pc-job.ts and tools/dev/remote-run.sh run bash and stay as they are).

## Test

Add a tests/repo assertion that .claude/agents/*.md does not contain `PIPESTATUS[0]` without the zsh form next to it; it fails on today's wp-implementer.md.

Closed 2026-12-09 (ideas-closeout-2026-12-09): done on main, evidence: commit c3fdd8bae (builder-brief-zsh-pipestatus): wp-implementer.md line 56 names the zsh form, tests/repo/wp-implementer-pipestatus.test.ts pins it.
