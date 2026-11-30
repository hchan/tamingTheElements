---
status: idea
added: 2026-11-30
---

# Hero facing re-audit when redone roster24 sheets land

The 2026-11-29 audit (hero-facing-all-1129) found all 24 correct, but it judged the art by eye and `src/game/assets/native-facing.test.ts` only checks a declared table. The newest 12 heroes' art was scrapped and is being redone; each new baked sheet can face the other way. When a redone sheet lands: re-check it in the real game (`?hero=<slug>&foe=fiara` and the reverse, idle and attack frame, headless), update `NATIVE_FACING` if needed, and attach the screenshots. Optional: a pixel check for side-looking art if a reliable head-side signal is found. Sim: no.
