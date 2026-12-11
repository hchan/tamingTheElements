---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# Script usage and cd guards

1. build-large.sh cd'd into a deleted absolute worktree path with no guard; now cd's relative to the script, set -eu, quoted vars. Tests/repo check forbids literal /Users/ paths and unguarded cd in tools/**/*.sh.
2. tools/gen/gen-ability-sounds.mjs: usage + exit 2 on missing args, exit 1 on missing input or zero sprites, output untouched.
