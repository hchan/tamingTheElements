---
status: done
added: 2026-12-22
priority: high
size: S
sim: no
class: bug
---

# Refuse branches that carry a merge main rolled back

When merge:queue rolls back an rc21 merge on local main (reflog `reset: moving to`), builders that ran `git merge main` in that window keep the dropped merge. Seen 2026-12-22: merge 1e065affb (mq rc21 heal) was rolled back, yet the Hard-AI branch and the reclassify branch both carried it. The Hard-AI PC gate then went red on an unrelated no-host-literals failure from that code.

Fix: mq-add.sh and `check:builder` refuse a branch that contains a commit no longer reachable from main but still reachable from the main reflog as a merge `merge-queue` made. The refusal prints the bad merge and the fix (`git checkout main -- <files>`, or rebuild the branch from main).

Test: a tests/repo test that builds a temporary repo, merges, rolls back, merges into a feature branch and expects the refusal. Use mkdtemp under the repo `.scratch/`, not tmpdir(), and give the spawn a timeout.

## Outcome

New tools/ci/rolled-back-merges.ts (main reflog merges not on main but on the branch) is wired into mq-add-guard.ts as exit 80 (MQ_ADD_ROLLED_BACK_MERGE, mq-rc.ts); MQ_ADD_ALLOW_ROLLED_BACK=1 overrides. The exit-79 reverted-sha guard is unchanged. Test: tests/repo/mq-rolled-back-merge-guard.test.ts.
