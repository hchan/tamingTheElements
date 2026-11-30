---
status: done
added: 2026-11-30
sim: no
size: S
---

# Unit test for src/game/fx/shock-numbers.ts

`pool:check --next` lists `src/game/fx/shock-numbers.ts` as untested. Only `shock-view.test.ts` reaches it indirectly (superHit merge, rect publish); `pop`, `step`, `holdFade`, `seek`, `drop`, `release` and the cut-in fade of plain pops have no assertion. Add `src/game/fx/shock-numbers.test.ts` with a recording fake scene (Proxy text), exact outputs, mutation-checked. No behaviour change.
