---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# Replay paste box accepts a pasted share link

The clipboard-write fallback in replay-viewer.ts puts the full share link into the paste box, but `decodeShareText` only
accepts text starting with `{` or `TTE-REPLAY1:`, so Load says "Not replay text.". Fix: when the trimmed text contains
`#replay?`, hand the fragment to `readShareLink` and return its result.
