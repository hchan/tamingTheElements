import type Phaser from 'phaser';
import { visualBox } from '../views/hero-scale';
import { arcadeBodyScale } from '../views/display-scale';
import { EntityFlag, arcadePlayfield, type RenderView } from '@core/index';

/**
 * Stinging Filament cast FX (roster24, wind), view only: a fan of thin violet lines shot along the caster's aim, drawn with a
 * Phaser particle emitter (the ability stays procedural, no art asset: the line texture is generated). There is no sim event
 * on cast, so the view reads a rise of the action-bar slot's `readyTick` (as Snag and Kindrel do). Reduced motion: a narrower
 * fan of three lines.
 */
export const STING_SPRITE = 'stingingFilament';
const STING_TEX = 'stingLine';
const STING_COLOR = 0xa070e0;
export const STING_COUNT = 7;
const STING_SPREAD_DEG = 36;
/** Particle life (ms). QA r39: at 260 ms with alpha fading from the first frame, the fan was gone before a capture or a glance saw it. */
export const STING_LIFE_MS = 480;
/** Fraction of the life held at alpha 1.0 before the fade (480 ms x 0.7 = 336 ms >= 0.3 s). */
export const STING_HOLD = 0.7;
export const STING_SPEED = { min: 170, max: 290 };
const DEPTH = 6.2;
const BENCHED_OR_DEAD = EntityFlag.benched | EntityFlag.dead;

/**
 * Phaser particle angles (degrees, 0 = east, clockwise on screen) of a fan of `count` rays centred on dir8 `dir` (0 east,
 * 2 north, 4 west, 6 south) and `spreadDeg` wide in total. One ray points straight along the aim when `count` is odd.
 */
export function stingFanAngles(dir: number, count: number, spreadDeg: number): number[] {
  const centre = -dir * 45;
  if (count <= 1) return [centre];
  const out: number[] = [];
  for (let i = 0; i < count; i++) out.push(centre + (i / (count - 1) - 0.5) * spreadDeg);
  return out;
}

/** Particle alpha at life fraction `t` (0 spawn, 1 death): 1.0 through the hold, then a linear fade. */
export function stingAlpha(t: number): number {
  return t <= STING_HOLD ? 1 : Math.max(0, (1 - t) / (1 - STING_HOLD));
}

/** True on the tick a cast starts: the slot's `readyTick` rose over the last sampled one (the fan spawns that same tick). */
export function stingSpawnsOn(prev: number | undefined, readyTick: number): boolean {
  return prev !== undefined && readyTick > prev;
}

/** The cast facing: the 8-way aim in Arcade (where the filament actually flies), else the 4-way facing. */
export function stingCastDir(arcade: { aim(id: number): number } | undefined, c: { id: number; dir: number }): number {
  return arcade ? arcade.aim(c.id) : c.dir;
}

export function mountStingFx(arena: Phaser.Scene, view: RenderView, reduceMotion: () => boolean): void {
  let emitter: Phaser.GameObjects.Particles.ParticleEmitter | undefined;
  const lastReady = new Map<number, number>();
  let lastRound = -1;
  let queue: number[] = [];
  let cur = 0;

  const build = (): Phaser.GameObjects.Particles.ParticleEmitter => {
    if (!arena.textures.exists(STING_TEX)) {
      const g = arena.make.graphics({}, false);
      g.fillStyle(0xffffff, 1).fillRect(0, 0, 44, 3);
      g.generateTexture(STING_TEX, 44, 3);
      g.destroy();
    }
    // `rotate` runs before `angle` on emit, so it takes the next ray and `angle` reuses it; each line lies along its own flight.
    return arena.add
      .particles(0, 0, STING_TEX, {
        emitting: false,
        lifespan: STING_LIFE_MS,
        speed: STING_SPEED,
        tint: STING_COLOR,
        alpha: { start: 1, end: 0, onUpdate: (_p, _k, t: number) => stingAlpha(t) },
        scaleX: { start: 1, end: 0.35 },
        blendMode: 'ADD',
        rotate: { onEmit: () => (cur = queue.shift() ?? 0) },
        angle: { onEmit: () => cur },
      })
      .setDepth(DEPTH);
  };

  const tick = (): void => {
    const round = view.arcade()?.round ?? 0;
    if (round !== lastRound) {
      lastReady.clear();
      lastRound = round;
    }
    for (const team of [0, 1]) {
      const slot = view.actionBar(team)?.abilities.find((s) => s.sprite === STING_SPRITE);
      if (!slot) continue;
      const prev = lastReady.get(team);
      lastReady.set(team, slot.readyTick);
      if (!stingSpawnsOn(prev, slot.readyTick)) continue;
      view.forEachCharacter((c) => {
        if (c.team !== team || (c.flags & BENCHED_OR_DEAD) !== 0) return;
        const vb = visualBox(c.x, c.y, c.w, c.h, view.arcade() ? arcadeBodyScale(c.sprite, c.h) : 1, { x: 0, y: 0, w: 0, h: 0 }, view.arcade() ? arcadePlayfield().w : undefined);
        queue = stingFanAngles(stingCastDir(view.arcade(), c), reduceMotion() ? 3 : STING_COUNT, STING_SPREAD_DEG);
        emitter ??= build();
        emitter.explode(queue.length, vb.x + vb.w / 2, vb.y + vb.h / 2);
      });
    }
  };

  const off = (): void => {
    arena.events.off('postupdate', tick).off('shutdown', off).off('destroy', off);
    emitter?.destroy();
    emitter = undefined;
  };
  arena.events.on('postupdate', tick);
  arena.events.once('shutdown', off).once('destroy', off);
}
