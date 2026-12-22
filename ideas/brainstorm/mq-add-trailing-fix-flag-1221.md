---
status: idea
added: 2026-12-21
size: S
priority: medium
sim: no
class: bug
---

# mq-add.sh silently ignores a trailing --fix

`sh ~/claudetmp/mq-add.sh <branch> "<subject>" --fix` queued three rows on 2026-12-21 with no `--fix` field (`awk -F'\t' '{print NF}'` printed 2), so the rows waited behind the PC-gate freeze instead of landing. Accept `--fix` in any position, or refuse an unknown trailing argument with exit 2. Test: tests/repo/mq-add-subject.test.ts case where a trailing `--fix` either yields a 3-field row or exits 2 (fails on current main).
