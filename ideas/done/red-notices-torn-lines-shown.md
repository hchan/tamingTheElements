---
status: done
added: 2026-12-01
source: scout-c4-refill2
---
# red-notices-torn-lines-shown

files: tools/ci/red-notices.ts, tools/ci/red-superseded.ts, tests/repo/red-superseded.test.ts
goal: `readNotices` drops torn JSON lines without a word, so a red notice can disappear from the tick. Count the torn lines (export `readNoticesWithTorn` returning {notices, torn}) and have `liveNoticesText` add `(N unreadable red-notice line(s))`. The output must not be `(none)` when torn > 0.
test: a red-notices.jsonl with one valid line and one torn line yields text that contains "1 unreadable". With only a torn line the text is not "(none)". Fails today.
acceptance: a torn line is always visible. Valid-only output is byte-identical to today.
sim: no
size: S
