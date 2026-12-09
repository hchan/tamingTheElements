---
status: done
added: 2026-12-01
source: scout-c4-refill2
---

# e2e-runs-corrupt-history-count

files: tools/ci/e2e-runs.ts, tests/repo/e2e-runs.test.ts
goal: `parseHistory` skips corrupt and non-object nightly-history lines without a word, so a red night can drop out of the e2e:runs report. Count them and add a footer `N unreadable history line(s)` (and a `corrupt` field in --json).
test: lines [valid, "{torn", "[]"] give a report or JSON with corrupt=2. Fails today.
acceptance: the count is shown. Output without corrupt lines is unchanged.
sim: no
size: S
