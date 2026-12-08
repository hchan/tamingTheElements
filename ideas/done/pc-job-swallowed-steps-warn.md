---
status: done
added: 2026-12-01
source: scout-c4-detect
---

# pc-job swallowed steps print a WARN

tools/ci/pc-job.ts runs `playwright install chromium >/dev/null 2>&1 || true` and wraps the result fetch in `{ ... } || true`, so a failed browser install or a failed artifact fetch leaves no line in the job log. Keep them non-fatal but echo `WARN pc-job: <step> exit <rc>` into the job log. The job's overall rc and the finish() rc-98 rule stay unchanged.

Test: tests/repo/pc-job.test.ts, the rendered job.sh for a non-gate spec contains both WARN echoes. Size S, sim no.
