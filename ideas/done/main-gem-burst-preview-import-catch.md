---
status: done
added: 2026-12-13
priority: low
---

# Gem burst preview: catch a failed import or mount

`src/game/app/main.ts` loaded the dev-only `?ff=gemBurstPreview` chunk with no rejection handler, so a failed chunk load or a throw in
`mountGemBurstPreview` became an unhandled rejection and `#app` stayed blank. It now shows the same error screen as `enterPlay`
("The preview could not start"). Test: `src/game/app/main.dom.test.ts` "gem burst preview path".
