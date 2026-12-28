---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
---
# Chained Supers turn no large area lighter and darker more than once a second, and Reduce motion brings even the strict per-pixel count within the limit

## Goal

Ability effects that used to draw blank are drawn again (`ideas/done/every-move-draws-1228.md`). The earlier flash
measurement (`ideas/done/calm-fight-options-1227.md`) covered one match-up per team size, before that. Measure the worst
3v3 cases (largest, brightest, fastest effects and Supers) with Reduce motion off and on against WCAG 2.3.1 (no more than
three general or red flashes in any one second over a large enough area). Fix only a real breach or an effect that ignores
Reduce motion; keep the grim, muted look.

## Files

- `ideas/done/restored-effects-flash-safe-1228.md`

## Acceptance

- Flash counts per case are recorded against the limit; each fix has a test that failed on the old code.

## Outcome

No code change and no test added. Two 3v3 teams against Fiara (water: Curomo, Brazgor, Sindarosa; air: Echo, Zephra,
Abyssor), both sides chaining five Supers in about 1.4 s on the team's own weather stage, 4 s captured, on the PC with no
page errors. A temporary browser spec did the capture (`zz-flash-measure-1228.spec.ts`, long gate, in history at commit
4e85dac55f). Its detector read 6 on painted frames flashing at about 6 per second and 0 on a change too small to count.

Worst flashes in any one second (limit 3). "Area" counts a region that turns lighter or darker as a whole (turned-up
pixels net of turned-down). "Per pixel" counts each pixel's own flashes, so moving painted detail counts too: it is an
upper bound. Columns are 25 % of screen / 10 % of screen / 10-degree window.

| Case | Area | Per pixel | Red, window (per pixel; area) |
| --- | --- | --- | --- |
| Water | 0 / 1 / 1 | 2 / 4 / 5 | 1; 0 |
| Water, Reduce motion | 0 / 1 / 1 | 1 / 1 / 1 | 1; 0 |
| Air | 0 / 1 / 1 | 3 / 5 / 6 | 0; 0 |
| Air, Reduce motion | 0 / 1 / 1 | 1 / 2 / 2 | 0; 0 |

The largest one-step change was 30 to 35 % of the screen (the Super dim). Judged no breach: the per-pixel counts above 3
with motion on come from the large painted cut-in art sliding and zooming, and Reduce motion, which drops both, brings
them to 1 or 2. No effect was found that ignores Reduce motion (restored effects by reading `src/game/views/pose-vfx.ts`,
cut-ins by the numbers).

Unproven:

- Whether the per-pixel counts of 5 and 6 would be judged flashing. A PEAT or Harding analysis would settle it.
- The restored effects were barely exercised, because the chained cut-ins freeze the fight. That they are too small to
  matter is an estimate from code (a glow about 100 px and a charge ring about 200 px at 1920x1080).
- Lightning never fired. Frames were sampled every 32 ms under SwiftShader, not on a real display.
- Two teams against one computer hero. The 1227 numbers shrank the picture differently and are not directly comparable.
