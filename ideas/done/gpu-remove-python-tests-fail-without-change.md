---
status: done
added: 2026-12-07
sim: no
size: S
---

# gpu:remove Python tests not shown to fail without the change

## Problem

The Remove tests in tools/gpu-queue/test_ctl.py (branch worktree-agent-ac46cf62a65a997dc) were not shown to fail against the old ctl.py.

## Proposed fix

After merge, run them against the pre-change ctl.py and record the result in this idea or the commit.

## Test

The Remove tests fail against the pre-change ctl.py and pass against the new one; record both runs.

## Outcome (2026-12-07)

Ran `python3 -m unittest test_ctl -k Remove` from a copy under .scratch with ctl.py from ff27caddc^ (before gpu:remove). Before tightening: 4 of 6 failed (dir_still_present, dry_run_keeps_and_yes_removes [error], failed_delete, referenced_id_refused_78); 2 passed either way (yes_without_referenced, follower_joining_before_the_lock) because the old argparse also exits 2 on the unknown verb. Tightened both to assert the verb's own stderr ("--yes needs --referenced", "shared with other owners"); after that all 6 fail against the old ctl.py and pass against the new one. The two new two-process tests also fail against the old ctl.py (8 of 8 fail).
