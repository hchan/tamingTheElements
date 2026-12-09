---
status: done
priority: low
added: 2026-12-08
sim: no
size: small
---
# Replay share link: restore + after URLSearchParams
readShareLink turns a literal + into a space; decodeShareText strips whitespace, so an unescaped link reads as damaged. Turn spaces back into + before decoding. Files: replay-share.ts, replay-share.test.ts.
