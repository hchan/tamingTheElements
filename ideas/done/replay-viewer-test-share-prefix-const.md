---
status: done
sim: no
size: S
added: 2026-12-08
---

# SHARE_PREFIX in replay-viewer dom test

`replay-viewer.dom.test.ts` uses the literal `'TTE-REPLAY1:'` three times. Import `SHARE_PREFIX` from `./replay-share` instead. Test-only.
