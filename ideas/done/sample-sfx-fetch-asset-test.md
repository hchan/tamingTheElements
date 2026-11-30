---
status: done
added: 2026-11-30
---

# sample-sfx fetchAsset test

`fetchAsset` (src/game/audio/sample-sfx.ts) is untested. Add cases to src/game/audio/sample-sfx.test.ts with a stubbed `fetch`: ok response resolves to the body and the URL is `${BASE_URL}assets/<url>`; non-ok rejects with `404 <url>`. No source change.
