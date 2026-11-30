# Nightly: record why fix-prep fails; do not fall back to a stale green run

Two defects seen 2026-11-29: the fix job's blocker says only "could not prepare the fix worktree" with no reason, and the 02:00 "second chance" pushes the last green run (396f450) even when it is older than origin/main, so nothing is pushed.
Files: tools/ci/nightly-fix-prep.ts, the push-status code; tests that fail without the change.
Acceptance: blocker text carries the git error; a green run older than origin/main is reported as stale, not as the push candidate.
