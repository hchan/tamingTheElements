---
status: done
added: 2026-11-30
---

# Builder writes a result file

Problem: the coordinator opens builder transcripts to learn the outcome.

Acceptance:
- Every builder writes a 5-line result file in its worktree .scratch/ (sha, gate label, e2e ran on line, follow-ups, worktree clean).
- The builder brief template and a repo test (or scout:check) require it.
- The coordinator reads this file, not the transcript.
