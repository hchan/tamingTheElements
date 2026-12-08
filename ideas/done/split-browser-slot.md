---
status: done
added: 2026-12-01
---
# Split tools/ci/browser-slot.ts

## Problem
tools/ci/browser-slot.ts is 332 lines, over the keep-files-small target. It mixes lock handling, pure argument
parsing and port probing.

## Proposed fix
Move the pure argument/env parsing (parseCommand, headedFlag, positiveMs) to browser-slot-args.ts and the port
probing (portFree, portHolders, pickPort) to browser-slot-port.ts. browser-slot.ts re-exports the moved names so
imports and existing tests are unchanged. No behaviour change.

## Test
tests/repo/browser-slot-parts.test.ts covers the moved pure functions and the re-exports; existing
tests/repo/browser-slot*.test.ts stay green. Mutation check: break parseCommand, the new test fails.
