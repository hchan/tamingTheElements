---
status: done
added: 2026-12-24
priority: medium
sim: no
size: M
class: bug
---

# after-update-truth-check-1224

The live site is redeployed daily and `SIM_VERSION` changes often. A returning player (or a tab left open since yesterday)
must read the truth about replays, online matches, saved data and runs saved mid-way.

Acceptance: each proven player-visible problem is fixed with a test seen failing first; the rest is in
`ideas/brainstorm/after-update-leftovers-1224.md`.

## Outcome

Two player-visible problems, both fixed with a test seen failing first.

- Online: the relay pairs equal sim versions only, so a tab from before a deploy waited for an opponent for ever. A build now
  writes `sim-version.json` and the screen asks the player to reload when the site is newer. Tests:
  `src/game/app/online-quick-stale-build.dom.test.ts`, `src/game/app/online-stale-build.test.ts`,
  `tests/repo/built-sim-version.test.ts`. It helps only tabs loaded from a build that has the check.
- Replays: a replay newer than the tab did not say a reload would fix it. Test: `src/game/app/replay-viewer-truth.dom.test.ts`.

Fine as they were: older replays are refused in words everywhere they open; the open-games list never offers a game that
cannot be joined; older saves, key and pad bindings, World Tour runs and records still load or say they cannot; the About
version stamp and the keys-moved note are correct; there is no changelog.

Seen in a real browser: with a newer version published the Online screen reads "Update needed, reload the page." with a Reload
button; with the same version it offers a match (temporary Playwright spec, never committed).

Left: [after-update-leftovers-1224](../brainstorm/after-update-leftovers-1224.md).
