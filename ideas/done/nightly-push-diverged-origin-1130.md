---
status: done
added: 2026-11-29
---
# Nightly push said "diverged" for a green sha already inside origin/main

The 02:00 collect log (2026-11-29 09:00Z) refused the push with "origin/main is not an ancestor of the tested commit (diverged)" for green run 396f450, which is an ancestor of origin/main.

Findings: the ancestry test direction was fine (`is-ancestor origin/main tested` is the right fast-forward test); the run was simply older than origin/main and the blocker text was wrong, and nothing pushed the tip of main. Both were fixed later that day by 256bf5518 (message) and 41ed005f1 (tip fallback), after the log was written. Remaining slice: a real-git regression test for exactly that case (tested sha inside origin/main, origin/main behind main).

## Progress
- DONE slice: real-git test, tested sha already in origin/main, tip of main pushed

Done: merged on main as d6e1cdc82 Merge Merge Real-git test for nightly push tip fallback (nightly-push-diverged-origin-1130).
