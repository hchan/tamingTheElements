---
status: done
added: 2026-12-21
size: S
priority: medium
sim: no
class: bug
---

# mq-add.sh silently ignores a trailing --fix

`sh ~/claudetmp/mq-add.sh <branch> "<subject>" --fix` queued three rows on 2026-12-21 with no `--fix` field (`awk -F'\t' '{print NF}'` printed 2), so the rows waited behind the PC-gate freeze instead of landing. Accept `--fix` in any position, or refuse an unknown trailing argument with exit 2. Test: tests/repo/mq-add-subject.test.ts case where a trailing `--fix` either yields a 3-field row or exits 2 (fails on current main).

## Outcome

`tools/ci/mq-add.sh` now parses `--fix` in any position and exits 2 on any other flag or a third positional argument. Test: tests/repo/mq-add-subject.test.ts (trailing --fix and unknown trailing argument cases; both failed on the old script). The live ~/claudetmp/mq-add.sh is only a 2-line wrapper that execs this repo file, so the repo file is the source.
