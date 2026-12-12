---
status: done
priority: medium
added: 2026-12-12
---

# Unit test for tools/qa/playthrough.ts

## Problem

tools/qa/playthrough.ts had only a command-bit text test; its page scripts, screenshot paths, round-win check and tag-swap error text were tangled with Playwright and untested.

## Proposed fix

Extract the pure helpers into tools/qa/playthrough-pure.ts (behaviour unchanged) and unit test them.

## Test

tests/repo/qa-playthrough.test.ts (plus the existing tests/repo/playthrough-cmd-bits.test.ts, which still reads the SUPER and PRIMARY constants from playthrough.ts).
