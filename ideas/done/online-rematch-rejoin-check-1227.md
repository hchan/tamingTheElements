---
status: done
added: 2026-12-27
priority: medium
---
# Online rematches, rejoins and hidden tabs checked on bad links

The many-links check (208 matches) covered single matches only. A rematch, a player rejoining after a cut link and a tab hidden
mid-match have not been tried over slow, lossy or stalling links.

- Goal: play each case over simulated links in 1v1, 2v2 and 3v3 and check that both players agree, input works from the first tick,
  no sound, effect or HUD state carries over from the last match, and every wait ends in a clear message.
- Acceptance: each fault found is fixed with a test that fails without the fix; a small committed set of the cases, under 20 s in all.

## Outcome (2026-12-27)

Two real Online screens, the real relay rules and a headless arena, over delayed, jittery, lossy and stalling links (no Phaser, no
browser, no real relay). Committed cases: `src/game/app/online-links.dom.test.ts` (11 cases, 19 matches, about 10 s). A one-off sweep of
about 744 cut, half-open and hidden-tab cases found no desync and no two different end states.

Two faults, both fixed in `src/game/app/online-quick-flow.ts`, each with a case that fails without the fix:

- A player whose own link was cut for over 5 s forfeited ("Connection lost") although the service holds the match 10 s.
  Cases: the 6 s cuts and the both-cut case.
- A link lost just as the match ended told the player who stayed that the two games had ended differently. Case: "a link lost as the
  match ends".

Limits written down in `docs/ONLINE-CLIENT.md` (step 6) and `docs/NETCODE.md`, not changed: no rejoin after about 7 s; half-open cuts of
6 s or more end with no winner; a half-open player on the pick screen can leave the other waiting until the relay notices (Cancel works).
Effects, HUD and audio are not covered (no Phaser scene).
