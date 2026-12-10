---
status: done
sim: no
size: S
---
# dead-online-webrtc-css

Remove CSS left behind by 7d9d60e00 (WebRTC removal): #onlineStatus, #onlineShare, #onlineQr, #onlineLink, #onlineSetup and .onlineStrip match nothing in src TS or index.html. Delete them from 14-online.css and 22-online-live.css, keep the live .onlineLive/.onlineChip/.onlineBig/.onlineIntro rules, and pin the removal with a negative test in tests/repo/online-live-min-text-css.test.ts.
