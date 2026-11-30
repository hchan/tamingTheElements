---
status: done
added: 2026-11-30
---
# 05:00 slot runs the fix loop on exit 21; nightly lock carries a pid

Review findings #2 and #3 (brief B2 in ~/claudetmp/epic-fix-plan.md).

- #2: `nightly-diagnose-slot.ts` only started `nightly-fix run --resume-night` on diagnose exit 20. The coordinator marks the night (exit 21) before 05:00, so the second pusher never ran. The slot now runs the loop on 20 and 21.
- #3: `nightly-fix.lock` had no pid and went stale only after 12 h, so a hard-killed 02:00 job read as "fine" in diagnose and blocked the 05:00 loop. The lock now holds the pid (`tools/ci/nightly-lock.ts`); it is dead when the pid is gone or when it is past the hard stop plus 30 min.

Follow-up filed: ideas/brainstorm/redmain-nightly-lock-use-lockdead.md.
