import type Phaser from 'phaser';
import type { RenderView, SimWorld } from '@core/index';
import { playSfx } from '../audio/sfx';
import { EventFx, createPhaserFxSink, type FxPoint } from '../fx/event-fx';
import { getPrefs } from '../platform/a11y/prefs';
import type { ArcadeHudModel } from '../hud/arcade-hud';
import type { CharacterView } from '../views/character-view';
import type { EntityViewPool } from '../views/entity-view-pool';

/** What the event effects read back from the Arena (all view-side state). */
export interface ArenaFxDeps {
  scene: Phaser.Scene;
  world: SimWorld;
  view: RenderView;
  pool: EntityViewPool<CharacterView>;
  hud: ArcadeHudModel | undefined;
  arcade: boolean;
  /** True while frame-timed effects hold their frame (paused sim, unless the test hook ages them; or ended). */
  held: () => boolean;
}

/** Builds the Arena's per-event effects with its Phaser sink (damage numbers, hit flashes, pops). */
export function createArenaFx(d: ArenaFxDeps): EventFx {
  const { view, pool, hud, arcade, world } = d;
  return new EventFx(
    createPhaserFxSink(
      d.scene,
      (id) => pool.peek(id),
      (id) => {
        let p: FxPoint | undefined;
        view.forEachCharacter((c) => {
          if (c.id === id) p = { x: c.x + c.w / 2, y: c.y + c.h / 2, h: c.h };
        });
        return p;
      },
      d.held,
      () => view.tick,
      hud && ((x, y, amount, scaled, counter, target) => { hud.spawn(x, y, amount, scaled, counter, target); }),
      () => getPrefs().highContrast,
      (id) => {
        let sprite: string | undefined;
        view.forEachCharacter((c) => { if (c.id === id) sprite = c.sprite; });
        return sprite;
      },
      () => getPrefs().reduceMotion,
    ),
    { reducedMotion: () => getPrefs().reduceMotion, arcade, elementOf: (id) => pool.peek(id)?.element, maxLifeOf: (id) => world.state.maxHp[id], teamOf: (id) => world.state.team[id] ?? 0, sfx: playSfx },
  );
}
