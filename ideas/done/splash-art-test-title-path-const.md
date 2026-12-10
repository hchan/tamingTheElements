---
status: done
sim: no
size: S
added: 2026-12-08
---

# splash-art test: use TITLE_PATH

src/game/platform/splash-art.test.ts line 23 repeats the 'img/arena-art/splash.webp' literal; import the exported `TITLE_PATH` from splash-art.ts instead. Test-only.
