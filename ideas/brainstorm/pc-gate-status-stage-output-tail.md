---
status: brainstorm
size: S
added: 2026-11-30
---

# pc:gate status prints the failing stage's last lines

When a PC gate job is red, pc:gate status shows only the stage name (e.g. test:dom FAIL exit 1). Print the last 20 lines of that stage's own output from the job log (or say 'log has no stage output' when the log is cut before it, which happened for job 740733). Pure parse function with a test using a fixture log in tests/repo; tools/ci/pc-gate*.ts only.
