# first-run-hint: drop the dead rotate-overlay check

status: done
added: 2026-12-08
sim: no
size: S

Commit bef047817 removed the rotate overlay, but `first-run-hint.ts` still polled `#rotateOverlay` through `rotateBlocked()` (three call sites, a magic 250 ms poll). Remove it and its two dead-path tests.
