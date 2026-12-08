---
status: done
added: 2026-11-30
sim: no
size: small
parent: replays-and-training
---
# Replay share link
Copy-text sharing exists (`replay-share.ts`). Add "Copy replay link": the page URL with the share text as a `#replays` parameter; opening it loads the replay through parseReplayChecked and the playback hash check. Over a length cap, fall back to copy text with a message. Files: replay-share.ts (+ test), replay-viewer.ts. Do not edit src/ui/router.ts.
