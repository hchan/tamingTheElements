---
status: done
added: 2026-11-12
---

# Link and cancel combos

Source of the idea: Street Fighter II / Marvel vs Capcom. SFII's combos were found by accident from hit stun. Allow cancelling a normal into a special on hit, and one-frame links; combo counter and damage scaling already exist, so tune scaling and add a combo trial mode.

## Progress (2026-11-29)

Built (all in src/core, shipped): combo counter and `comboEnded` events (`arcade/combo.ts`), combo damage scaling, juggle stun
decay and stun caps (`HIT_STUN_TICKS`, `JUGGLE_STUN_STEP`, `COMBO_STUN_CAP_TICKS`), counter hits, dash cancel of melee
recovery within `DASH_CANCEL_TICKS` (10) of a confirmed hit, dash-to-attack cancel (`DASH_ATTACK_CANCEL_FROM`), combo HUD
(`src/game/hud/arcade-hud.ts`), Training panel with frame data of the last cast (`src/game/app/training-frame-data.ts`).

Built now (view only): `src/game/hud/cancel-window.ts`, a pure tracker that infers the dash-cancel window from the combo count
and reports ticks left (not yet drawn; wiring into the Training panel is the next view slice).

Missing, ranked:
1. View: draw the cancel-window indicator in the Training panel (no core).
2. View: Training readout of hit-stun left on the foe and the gap to the next hit (`RenderArcade.stunLeft`, no core).
3. Core: normal-into-special cancel on hit (new cancel rule, SIM_VERSION bump, goldens; touches src/core).
4. Core: expose `DASH_CANCEL_TICKS` (and `confirmTick` in `RenderArcade`) so the view reads the exact window (src/core/index.ts, view.ts).
5. Core/data: tune combo scaling and one-frame link windows (balance, goldens; touches src/core).
6. Mode: combo trial mode (new view/app code; a scripted dummy exists in `training-dummy.ts`; may need no core).
