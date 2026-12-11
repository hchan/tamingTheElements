---
status: done
sim: no
size: S
added: 2026-12-08
---

# Builder template: capture exit codes with $? not PIPESTATUS

Builders on zsh reported blank exit codes (PIPESTATUS unsupported) or piped vitest through tail. Template line: run the command alone, then echo $? on the next line; scouts grep tests/repo for a same-scope test before proposing a new one.
