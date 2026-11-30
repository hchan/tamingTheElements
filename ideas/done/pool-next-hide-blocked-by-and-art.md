---
status: done
added: 2026-11-29
sim: no | size: S | blocked-by: none
---

# pool:check --next hides blocked-by and art ideas

`--next` still lists ideas whose front matter has `blocked-by:` (backend, PC, owner) or whose remaining work is art (art session owns it), so the coordinator probes each by hand (chat-lobby, wispera-fearful-lightning, treenoc-sheet-ground-shadow-rebake, qa-r47-tour-card-portrait-art).
Task: in tools/ci/pool-check-next.ts hide an idea whose `blocked-by` is not `none` (print the count as "hidden N blocked") and tag art ideas by an `art` front-matter or name rule already used for the "8 art" hidden count; test in tests/repo/pool-next.test.ts. Serialize after pc-gated-claim (same files).

## Progress
- 2026-11-29 DONE: --next hides blocked-by ideas ("N blocked" in hidden line); art already hidden by class rule; --shared none = no shared files.
