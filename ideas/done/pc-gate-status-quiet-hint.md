---
status: done
added: 2026-11-30
sim: no
size: S
---
# pc:gate status: no submit --force hint in quiet hours

During the 22:30-07:00 quiet hours `pc:gate status` suggests `submit --force`, but a submit cannot run then. Print "quiet until 07:00" instead of the hint. Test: status output at a quiet-hour time and at a daytime time.

## Findings
