---
status: done
added: 2026-12-27
priority: medium
size: small
sim: no
class: visual
---

# "Press to join in" now stays clear of the round timer and the DAY / NIGHT badge, and the other screens looked at need no fix

## Goal

Take real-game pictures of screen variants nobody has looked at (result screen variants, World Tour end cards at 1920x1080, the
join-in prompt against the DAY / NIGHT badge in narrower windows, the sky words in that badge, Help in high contrast at the
largest size) and fix only what a player would notice.

## Files

- `ideas/done/unseen-screens-second-look-1227.md`
- `src/game/app/join-in-screen.ts`
- `src/game/app/join-in-screen.dom.test.ts`
- `docs/qa/join-prompt-tall-window-1227.png`

## Progress

- Pictures: a temporary spec (long gate: visual), run on the PC twice, then removed. Run 1 looked at everything; run 2 took the
  join prompt again after the fix.

## Outcome

Viewed (real game, Chromium with SwiftShader on the PC; a sample of the Help scroll slices, the measurements for all of them):

- Match result: draw, 3v3 win and 3v3 loss, at 1280x720 and 1920x1080, plain, high contrast and reduced motion. No fault. The
  result screen has no collapsed or expanded details, so there is nothing to view there.
- World Tour end cards at 1920x1080: challenges, defeat, "Game over", victory and bonus result. No fault.
- Sky words in the badge (ASH FALL, HEAT HAZE, RAIN, STORM, DUST, SANDSTORM, WIND, LIGHTNING) and DAY / NIGHT: clear of every
  other HUD box.
- Help, high contrast at the largest text size, 1280x720 and 1920x1080: no clipped text, no sideways scroll.
- Join prompt: fault. In a window taller than 16:9 (900x700, 1000x720) the words covered the round timer; at 900x506 they touched
  the badge.

Fixed: the prompt is placed on the picture instead of the window, on a thinner plate. Test that fails without it:
`src/game/app/join-in-screen.dom.test.ts` ("sits below the round timer band and above the DAY / NIGHT badge", seven window
sizes). After picture: `docs/qa/join-prompt-tall-window-1227.png` (900x700).

Not proven: windows narrower than 900 px (near 800 px the fixed-size plate would reach the badge again, by calculation); SKY FOG
was not pictured; a real GPU browser and other engines.
