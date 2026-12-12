---
status: idea
added: 2026-12-12
priority: medium
---

# Bloat Slime: burst globs and sticky floor not visible in the real game

Split from the closed [signature-slot3-ishimi](../done/signature-slot3-ishimi.md). The shots from tests/e2e/trap-slime-shot.spec.ts (green on the PC) show the arming and armed sac small and faint, and at burst and 20 ticks later no glob or sticky-floor painting under the foe, although the sim burst works (MIRED chip, slot cooldown). Check whether the burst/sticky branch in `src/game/fx/bloat-slime-paint.ts` draws for the sticky entry (armAt -1, traps() lists one Puddle entry at x 804, drawn 780..884), enlarge the sac, then re-shoot with the same spec. No sim change.
