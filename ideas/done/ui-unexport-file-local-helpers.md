---
status: done
added: 2026-12-08
sim: no
size: S
---

# Unexport file-local UI helpers

Remove `export` from HELP_MORE_LABEL and HELP_SECTIONS (src/ui/screens/help.ts), REPEAT_STUN_RESET_SECONDS (help-guide.ts) and wheelSvg (guide.ts): nothing outside their own file references them.
