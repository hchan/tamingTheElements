---
status: done
priority: low
added: 2026-12-08
---

# stalemate-probe unreadable --find / --cases file

## Problem

`--find` and `--cases` do `JSON.parse(readFileSync(path))` outside the argument try block, so a missing or non-JSON file prints a raw stack and exits 1.

## Proposed fix

Exported `readJsonFile(path, flag)` throws a clean error naming the flag and path; main prints one line plus usage and exits 2 (as tools/replay-verify.ts does).
