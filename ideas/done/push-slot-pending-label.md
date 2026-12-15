---
status: done
priority: low
sim: no
added: 2026-12-15
---

# Push slot names a pending run next to new-red

Second half of push-slot-newred-label-1215: when the nightly status re-read at the new-red verdict is a pending run at another sha, the push status blockers add `tonight's run at <sha7> is pending`. Exit code unchanged (0). Test: tests/repo/push-slot-newred-label.test.ts.
