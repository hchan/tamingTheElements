import type Phaser from 'phaser';
import { beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({ default: { Math: { Vector2: class { constructor(public x: number, public y: number) {} } } } }));

import { EntityFlag, SwapBlock, assistView, characterId, collectCommands, createMatch, createRenderView, step, type CharacterId } from '@core/index';
import { arcadeBot, arcadeSetup } from '../app/arcade-setup';
import { Emitter } from '../fx/terrain-view-testkit';
import { arcadeBarOf, buildSlots } from './action-bar';
import { AssistIndicator } from './assist-indicator';
import { collectSide } from './bars';
import { newHudFlags } from './hud-ctx';
import { HudPortraits } from './hud-portraits';
import { tagPill } from './slim-hud';
import { mountTagView } from './tag-view';
import { GOLD } from './tag-view-draw';

// Whole team fights between two computer players on the real rules: every tick, what the HUD says about Tag and ASSIST is
// held against the sim. A Tag the sim would refuse (round not in play, hit stun, an assist running) must not look ready.

const TEAMS = [0, 1] as const;
const HELD = SwapBlock.wait | SwapBlock.stun | SwapBlock.assisting;
const READY_FRAME = 0xb39653;

interface Call { m: string; args: unknown[] }
interface Fake { text: string; calls: Call[] }

/** A game object whose every method chains; `calls` holds what was drawn since the last `clear`. */
function fake(): Fake {
  const o: Fake = { text: '', calls: [] };
  const proxy: Fake = new Proxy(o, {
    get(target, key: string) {
      if (key in target) return target[key as keyof Fake];
      return (...args: unknown[]) => {
        if (key === 'clear') o.calls = [];
        else {
          if (key === 'setText') o.text = args[0] as string;
          o.calls.push({ m: key, args });
        }
        return proxy;
      };
    },
  });
  return proxy;
}

function fakeScene(): { scene: Phaser.Scene; events: Emitter; texts: Fake[]; graphics: Fake[] } {
  const events = new Emitter();
  const texts: Fake[] = [];
  const graphics: Fake[] = [];
  const keep = (list: Fake[]) => (): Fake => { const o = fake(); list.push(o); return o; };
  const scene = {
    events,
    time: { now: 0 },
    sys: { isActive: () => true },
    scale: { width: 1280, displaySize: { width: 1280 } },
    registry: { get: () => undefined, set: () => undefined },
    textures: { exists: () => false },
    add: { graphics: keep(graphics), text: keep(texts), image: keep([]) },
  } as unknown as Phaser.Scene;
  return { scene, events, texts, graphics };
}

/** The teams whose tag pill is drawn solid gold (ready) in these graphics calls. */
function litPills(calls: readonly Call[]): Set<number> {
  const lit = new Set<number>();
  calls.forEach((c, i) => {
    const rect = calls[i + 1];
    if (c.m === 'fillStyle' && c.args[0] === GOLD && c.args[1] === 0.85 && rect?.m === 'fillRect') lit.add(rect.args[0] === tagPill(0).x ? 0 : 1);
  });
  return lit;
}

const seen = { wait: 0, stun: 0, assisting: 0, partnerDown: 0, ready: 0 };
const wrong = { bar: new Map<string, string>(), pill: new Map<string, string>(), frame: new Map<string, string>(), assist: new Map<string, string>() };
const flag = (where: keyof typeof wrong, what: string, at: string): void => { if (!wrong[where].has(what)) wrong[where].set(what, at); };

function fight(team1: readonly string[], team2: readonly string[], seed: number): void {
  const [player, partner, partner2] = team1.map(characterId) as [CharacterId, CharacterId, CharacterId?];
  const [enemy, ...enemyBench] = team2.map(characterId) as [CharacterId, ...CharacterId[]];
  const setup = arcadeSetup({ player, partner, ...(partner2 ? { partner2 } : {}), enemy, ...(enemyBench.length > 0 ? { enemyBench } : {}), level: 'hard' }, seed);
  const world = createMatch(setup);
  const view = createRenderView(world);
  const agents = [arcadeBot(setup, 0, 2), arcadeBot(setup, 1, 2)] as const;
  const arena = fakeScene();
  const hud = fakeScene();
  mountTagView(arena.scene, hud.scene, view, () => undefined, () => ({ reduceMotion: false, highContrast: false }));
  const portraits = new HudPortraits(fakeScene().scene, newHudFlags(), { drawBar: vi.fn(), drawTrail: vi.fn() } as never, () => undefined);
  portraits.create();
  const chips = fakeScene();
  const assist = new AssistIndicator(chips.scene);
  const gfx = fake();

  for (let tick = 0; tick < 9000; tick++) {
    step(world, collectCommands(world, agents));
    const ar = view.arcade();
    if (!ar || ar.phase === 4) break;
    arena.events.emit('postupdate');
    const pills = litPills(hud.graphics[0]?.calls ?? []);
    const partnerUp = [false, false];
    for (const team of TEAMS) view.forEachCharacter((c) => { if (c.team === team && c.id !== ar.active(team) && (c.flags & (EntityFlag.alive | EntityFlag.dead)) === EntityFlag.alive) partnerUp[team] = true; });
    assist.draw(assistView(world.state), false, partnerUp);

    for (const team of TEAMS) {
      const bits = ar.swapBlock(team);
      const held = (bits & HELD) !== 0;
      const why = `bits ${String(bits & HELD)}`;
      const at = `seed ${String(seed)} tick ${String(tick)} team ${String(team)}`;
      const bar = view.actionBar(team);
      const side = collectSide(view, team);
      if (!bar || !side.active) continue;
      const benchUp = side.bench.some((c) => !c.dead);
      const ready = benchUp && bar.swapReadyTick <= bar.tick;
      if ((bits & SwapBlock.wait) !== 0) seen.wait++;
      if ((bits & SwapBlock.stun) !== 0) seen.stun++;
      if ((bits & SwapBlock.assisting) !== 0) seen.assisting++;
      if (ready && !held) seen.ready++;

      const swaps = buildSlots(bar, undefined, arcadeBarOf(ar, team, false)).filter((slot) => slot.kind === 'swap');
      swaps.forEach((slot, i) => {
        if (bar.swaps[i]?.dead === false && slot.disabled !== held) flag('bar', `${why} disabled ${String(slot.disabled)}`, at);
      });
      side.bench.forEach((c, i) => {
        if (c.dead) return;
        gfx.calls.length = 0;
        portraits.drawChip(gfx as never, view, team, i, c);
        const lit = gfx.calls.find((g) => g.m === 'lineStyle')?.args[1] === READY_FRAME;
        if (lit !== (ready && !held)) flag('frame', `${why} lit ${String(lit)}`, at);
      });
      if (pills.has(team) !== (ready && !held)) flag('pill', `${why} lit ${String(pills.has(team))}`, at);

      const chip = assistView(world.state).length > 0 ? chips.texts[team]?.text : undefined;
      if (chip === undefined) continue;
      const running = (assistView(world.state)[team]?.phase ?? 0) !== 0;
      if (!partnerUp[team] && !running) {
        seen.partnerDown++;
        if (chip !== 'NO ASSIST') flag('assist', `no partner reads ${chip.replace(/\d+/, 'N')}`, at);
      } else if (chip === 'NO ASSIST') flag('assist', 'living partner reads NO ASSIST', at);
    }
  }
}

describe('what the HUD says about Tag and ASSIST in whole fights', () => {
  beforeAll(() => {
    fight(['wispera', 'treenoc'], ['fiara'], 7919);
    fight(['curomo', 'echo', 'wispera'], ['pax', 'sindarosa', 'treenoc'], 15838);
  });

  it('met every case it is meant to check', () => {
    for (const [name, n] of Object.entries(seen)) expect(n, name).toBeGreaterThan(0);
  });
  it('greys the Tag box whenever the sim refuses a tag', () => {
    expect([...wrong.bar]).toEqual([]);
  });
  it('lights the Tag pill only when a tag would be accepted', () => {
    expect([...wrong.pill]).toEqual([]);
  });
  it('lights the bench frame only when a tag would be accepted', () => {
    expect([...wrong.frame]).toEqual([]);
  });
  it('reads NO ASSIST once no partner is left to call', () => {
    expect([...wrong.assist]).toEqual([]);
  });
});
