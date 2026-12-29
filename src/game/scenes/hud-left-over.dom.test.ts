// @vitest-environment happy-dom
// What the Hud scene keeps from the last frame must go when it no longer applies (hud-pictures-left-between-rounds-1229).
import { describe, expect, it, vi } from 'vitest';
import {
  ARCADE_WORLD_BASE, ArcadeW, EntityFlag, RoundPhase, characterId, createMatch, createRenderView, step, type RenderView,
} from '@core/index';

vi.mock('phaser', () => {
  function Scene(): void {}
  const Phaser = { Scene, Scenes: { Events: { SHUTDOWN: 'shutdown', DESTROY: 'destroy' } }, Math: {}, Events: {}, GameObjects: {}, Textures: {}, Tweens: {}, Input: {}, Sound: {}, Loader: {}, Cameras: {}, Physics: {}, Display: {} };
  return { default: Phaser, ...Phaser };
});
vi.mock('../boot/viewport', async (orig) => ({ ...(await orig<object>()), crisp: (_scene: unknown, style: object) => style }));

import { Hud } from './Hud';
import { arcadeSetup } from '../app/arcade-setup';
import { DEFAULT_PICK } from '../app/arcade-pick';
import { TRAIL_COLOR } from '../hud/slim-hud';
import { char } from '../views/pose-layer-test-kit';

/** A sub-view whose every method does nothing. */
const quiet = (): unknown => new Proxy({ labels: [] }, { get: (t, k) => (k in t ? t[k as 'labels'] : (): void => undefined) });

/** The real Hud scene and its real bar painter over a recording Graphics; the portraits, labels and chips are left out. */
function mount(view: RenderView, arcade: boolean) {
  const hud = new Hud() as unknown as Record<string, unknown>;
  const lines: number[] = [];
  let color = 0;
  const gfx = {
    clear: () => { lines.length = 0; },
    lineStyle: (_w: number, c: number) => { color = c; return gfx; },
    lineBetween: () => { lines.push(color); return gfx; },
  };
  const texts: { visible: boolean; text: string }[] = [];
  const text = () => {
    const t = {
      visible: true, text: '', style: {},
      setOrigin: () => t, setDepth: () => t, setPosition: () => t, setAlpha: () => t, setColor: () => t,
      setText: (s: string) => { t.text = s; return t; },
      setVisible: (v: boolean) => { t.visible = v; return t; },
    };
    texts.push(t);
    return t;
  };
  hud.add = { text };
  hud.time = { now: 0 };
  hud.gfx = gfx;
  hud.view = view;
  if (arcade) hud.arcade = { meters: [{ full: 0 }, { full: 0 }] };
  for (const k of ['portraitView', 'lifeRow', 'statusChips']) hud[k] = quiet();
  hud.drawArcade = (): void => undefined;
  hud.refreshPrefs = (): void => undefined;
  (hud.bars as { drawBar: () => void }).drawBar = () => undefined;
  const flags = hud.flags as { arcade: boolean; highContrast: boolean };
  flags.arcade = arcade;
  return {
    flags,
    draw: () => { (hud.update as () => void).call(hud); },
    trail: () => lines.filter((c) => c === TRAIL_COLOR).length,
    words: () => texts.filter((t) => t.visible).map((t) => t.text),
  };
}

describe('the life bars at sudden death', () => {
  it('two rounds run out with nobody hit: sudden death starts with no lost-life streak', () => {
    const world = createMatch(arcadeSetup({ ...DEFAULT_PICK, player: characterId('rokcore') }, 1, true, true));
    const view = createRenderView(world);
    const hud = mount(view, true);
    for (let t = 0; t < 3000 && view.arcade()?.sudden !== true; t++) {
      if (view.arcade()?.phase === RoundPhase.fight) world.state.arcade[ARCADE_WORLD_BASE + ArcadeW.roundTimer] = 1;
      step(world, [0, 0]);
      hud.draw();
    }
    expect(view.arcade()?.sudden).toBe(true);
    expect(hud.trail()).toBe(0);
  });
});

describe('the bench regen words when high contrast comes on during a fight', () => {
  it('go with the plates they belong to', () => {
    const team = [char({ id: 0 }), char({ id: 1, flags: EntityFlag.benched, hp: 40, maxHp: 100, restCap: 100 })];
    const view = {
      tick: 1,
      arcade: () => undefined,
      forEachCharacter: (visit: (c: ReturnType<typeof char>) => void) => { team.forEach(visit); },
      forEachStatus: () => undefined,
    } as unknown as RenderView;
    const hud = mount(view, false);
    hud.draw();
    expect(hud.words()).toHaveLength(1);
    hud.flags.highContrast = true; // the system's contrast setting, read again during the fight
    hud.draw();
    expect(hud.words()).toEqual([]);
  });
});
