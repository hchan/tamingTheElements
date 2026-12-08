---
status: done
added: 2026-12-01
source: scout c4 refill7b
sim: no
size: S
---

# e2e:runs hides unreadable history and git failures

`tools/ci/e2e-runs.ts` treated every read error on nightly-history.jsonl as "no history yet" and exited 0, and git failures (subject, behind) were unreported. Only ENOENT stays quiet; other read errors and git failures print a warning naming the file or command, exit 1, and the JSON carries an `error` field.
