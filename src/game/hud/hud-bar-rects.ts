import { mainBar, sideOffset } from './bars';
import { METER_Y, SEGMENT_H } from './arcade-hud';
import { METER_W, meterX } from './meter-math';
import { slimBar } from './slim-hud';

/** A screen rectangle in Hud logical px (the 1280 x 720 space the e2e specs read; top-left origin). */
export interface HudRect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** One side's top bars: the life bar and, in the arcade HUD only, the SUPER meter row (null otherwise). */
export interface HudBarSide {
  readonly life: HudRect;
  readonly super: HudRect | null;
}

/** Test-probe read-out (`__TTE__.hudBars()`): both players' top bars, team 0 first. */
export type HudBarRects = readonly [HudBarSide, HudBarSide];

/** Pure geometry of both players' top HUD bars (no Phaser): the same numbers the Hud draws with. */
export function hudBarRects(arcade: boolean): HudBarRects {
  const side = (team: 0 | 1): HudBarSide => {
    if (!arcade) {
      const g = mainBar(sideOffset(team));
      return { life: { x: g.minX, y: g.y - g.lineMax / 2, w: g.maxX - g.minX, h: g.lineMax }, super: null };
    }
    const g = slimBar(team);
    const inner = team === 0 ? slimBar(0).maxX : slimBar(1).minX;
    return {
      life: { x: g.minX, y: g.y - g.lineMax / 2, w: g.maxX - g.minX, h: g.lineMax },
      super: { x: meterX(team, inner), y: METER_Y, w: METER_W, h: SEGMENT_H },
    };
  };
  return [side(0), side(1)];
}
