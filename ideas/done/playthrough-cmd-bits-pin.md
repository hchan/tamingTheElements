---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# Pin the playthrough harness command bits to Cmd

tools/qa/playthrough.ts hardcodes SUPER (1 << 13) and PRIMARY (16). A repo test reads the file as text and asserts both equal Cmd.super and Cmd.primary.
