---
status: done
added: 2026-12-02
sim: no
size: S
priority: medium
---

# Arena: "Press to join in (J)" line is thin and low-contrast on fire and earth stages

Found while shooting `arena-tutorial-hint-text-contrast` (shots in `.scratch/remote-e2e/20261202-100342-short-0355ca/shots-named/`): under the HUD, centred below WINS, the small "Press to join in (J)" line has no plate or stroke and is the weakest text on the warm fire and earth floors. The Snag hint is Classic-only (no capture slot in the live Arcade bar) and the first-run card is a dark plate at about 16:1, both readable. Find the source of the join line, give it a plate or stroke from one style module with a contrast unit test, and re-shoot with `tests/e2e/arena-hint-contrast-shots.spec.ts`.
