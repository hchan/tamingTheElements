---
status: done
added: 2026-12-08
sim: no
size: S
priority: medium
---

# Redact bare home dir

redact() home-path rules need a trailing slash, so `cd /home/alice` or `HOME=/Users/bob` leak the user name. Match a path ending at end of line, whitespace, quote or colon.
