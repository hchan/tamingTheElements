---
status: idea
added: 2026-12-21
priority: medium
class: process
---

# coord:tick: bound or background pc:gate tick

`pc:gate tick` took over 120 s and blew the foreground Bash timeout in a coordinator tick on 2026-12-21, so the rest of the tick never printed. Run it in the background or bound it (timeout, then a "pc:gate tick slow" line) so the remaining tick steps print. Test the bound with a stub that sleeps.
