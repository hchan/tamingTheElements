---
status: done
added: 2026-12-01
source: scout-c4-refill2
---

## red-inbox-torn-lines-shown
files: tools/ci/red-inbox.ts, tests/repo/e2e-red-inbox.test.ts
goal: `readInbox` skips torn lines and rows without a key without a word, so an open e2e red can vanish from `openKeys`. Return a torn count and have the CLI listing print `N unreadable inbox line(s)`. Keep `openKeys` unchanged.
test: an inbox file with a torn line makes the listing output contain "1 unreadable". Fails today.
acceptance: torn and keyless lines are counted and shown. Open/close semantics are unchanged.
sim: no
size: S
pool:check exit 13 (no idea file yet; blocked only until filed)
