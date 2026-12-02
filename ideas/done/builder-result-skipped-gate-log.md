---
status: done
added: 2026-12-01
sim: no
size: S
---

# builder:result: skipped gate needs no gate log; claimed gate needs one

`builder:result --gate skipped --gate-log none` warns that the log `none` is unreadable; noise in a detector trains people to ignore it. Skipped: log optional or `none`, no warning. Any other gate label with a missing or unreadable log: loud error line and non-zero exit, so a claimed pass without a log cannot slip through. Align the wp-implementer brief line.
