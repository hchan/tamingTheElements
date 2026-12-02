---
status: done
added: 2026-12-02
sim: no
size: S
---
# red:inbox listing hides the e2e row `unreadable` field

## Problem

`tools/ci/e2e-red-inbox.ts:22-23,83` sets `unreadable: <count>` on an e2e red row when every Playwright report was unreadable (`files: []`).
`inboxListing` in `tools/ci/red-inbox-cli.ts:9-14` lists only `red-inbox.jsonl` keys and never reads e2e rows, so a human running
`pnpm red:inbox` sees "red inbox: empty" and reads it as "no reds".

## Proposed fix

`red-inbox-cli.ts`: add `e2eRedLines(rows)`; a row with `unreadable > 0` prints `reports unreadable: N`, other rows print their files.
`inboxListing(file, e2eRows = [])` appends those lines; the CLI entry passes `readE2eRedInbox(cwd)`.

## Test

`tests/repo/red-inbox-cli-unreadable.test.ts`: a row with `unreadable: 2` shows `reports unreadable: 2`; a row without it shows its files and no marker.
