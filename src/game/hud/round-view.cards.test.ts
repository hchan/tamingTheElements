import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import { EntityFlag, RoundPhase, SimEventKind, type RenderArcade, type RenderCharacter, type RenderView, type SimEvent } from '@core/index';
import { Emitter } from '../fx/terrain-view-testkit';
import { mountRoundView, roundState } from './round-view';

// Was sf-juice-shot.spec.ts (1280 and 1920 viewports plus reduced motion): the round-start name cards fill the intro, are gone when FIGHT!
// shows, stay gone under the K.O. banner, and reduced motion still shows the names at once. Page-side the cards are the Hud's pooled texts.
/** `setColor` calls on every text so far: Phaser redraws and re-uploads a text on each one, changed or not. */
let colorWrites = 0;
function fakeScene(): { scene: Phaser.Scene; events: Emitter } {
  const events = new Emitter();
  const obj = (): Record<string, unknown> => {
    const o: Record<string, unknown> = { text: '', visible: true, displayWidth: 100, displayHeight: 20 };
    const chain = (f?: (...a: never[]) => void) => (...a: never[]) => { f?.(...a); return o; };
    Object.assign(o, {
      setOrigin: chain(), setDepth: chain(), clear: chain(), fillStyle: chain(), fillCircle: chain(), lineStyle: chain(), strokeCircle: chain(),
      lineBetween: chain(), fillRect: chain(), strokeRect: chain(), setY: chain(), setBlendMode: chain(), fillEllipse: chain(), setPosition: chain(),
      setText: chain((t: string) => { o['text'] = t; }), setVisible: chain((v: boolean) => { o['visible'] = v; }), setScale: chain(), setAlpha: chain(),
      setColor: chain(() => { colorWrites++; }), setFontSize: chain(), setLineSpacing: chain(), setAlign: chain(), setStroke: chain(), destroy: () => undefined,
    });
    return o;
  };
  const scene = {
    events, scale: { width: 1280, displaySize: { width: 1280 } }, sys: { isActive: () => true },
    registry: { values: new Map<string, unknown>(), get(k: string) { return this.values.get(k); }, set(k: string, v: unknown) { this.values.set(k, v); }, remove(k: string) { this.values.delete(k); } },
    add: { text: obj, graphics: obj },
  } as unknown as Phaser.Scene;
  return { scene, events };
}

const chr = (id: number, team: number, sprite: string): RenderCharacter => ({
  id, team, sprite, dir: 0, flags: EntityFlag.alive, x: 100, y: 300, px: 100, py: 300, w: 80, h: 80, hp: 1000, maxHp: 1000, restCap: 1000, element: 'fire',
});
const ev = (tick: number, kind: number, seq: number, payload: Record<string, number> = {}): SimEvent => ({ ...payload, tick, sourceId: 0, kind, seq }) as SimEvent;

function run(reduceMotion: boolean) {
  let tick = 0;
  const chars = [chr(0, 0, 'fiara'), chr(1, 1, 'pax')];
  const arcade = {
    frozen: false, gameTick: 0, slowHold: false, comboHits: [0, 0], comboDamage: [0, 0], meter: [0, 0], magic: [0, 0], round: 1, phase: RoundPhase.intro, timer: 4500, sudden: false,
    roundsWon: [0, 0], stage: 0, weather: 0, weatherLeft: 0, weatherCharge: [0, 0], swapLeft: 0, swapTo: 0, patchCount: 0, patches: [], traps: [], trapRing: [], trapOwner: [], trapLatched: [], trapPool: [], trapMoment: [], hazard: [],
    heroId: () => 'fiara', mireLeft: () => 0, stunLeft: () => 0, rootLeft: () => 0,
  } as unknown as RenderArcade;
  const view = { get tick() { return tick; }, arcade: () => arcade, forEachCharacter: (f: (c: RenderCharacter) => void) => { for (const c of chars) f(c); } } as unknown as RenderView;
  const arena = fakeScene();
  const hud = fakeScene();
  const feed = mountRoundView(arena.scene, hud.scene, view, () => undefined, () => ({ reduceMotion, highContrast: false }));
  hud.events.emit('create');
  return {
    at: (t: number) => { tick = t; hud.events.emit('update'); },
    feed, arcade, cards: () => roundState(hud.scene)?.cards, state: () => roundState(hud.scene),
  };
}

describe('round name cards in the Hud (was sf-juice-shot e2e)', () => {
  for (const reduced of [false, true]) {
    it(`${reduced ? 'reduced motion' : 'normal'}: names fill the intro, clear before FIGHT!, and K.O. shows with no cards`, () => {
      const r = run(reduced);
      r.at(1);
      r.feed([ev(1, SimEventKind.roundStarted, 0, { round: 1 })]);
      r.at(31);
      expect(r.cards()).toEqual(['FIARA', 'PAX']);
      r.arcade.phase = RoundPhase.fight;
      r.at(91);
      r.feed([ev(91, SimEventKind.fight, 0)]);
      r.at(92);
      expect(r.state()).toMatchObject({ main: 'FIGHT!', cards: ['', ''] });
      r.feed([ev(200, SimEventKind.ko, 0, { team: 1, perfect: 0 })]);
      r.at(200);
      expect(r.state()).toMatchObject({ main: 'K.O.', visible: true, cards: ['', ''] });
    });
  }
});

describe('a held round banner redraws no text', () => {
  it('writes no colour again while the banner and the name cards stay up', () => {
    const r = run(false);
    r.at(1);
    r.feed([ev(1, SimEventKind.roundStarted, 0, { round: 1 })]);
    r.at(31);
    expect(r.cards()).toEqual(['FIARA', 'PAX']);
    colorWrites = 0;
    for (let i = 0; i < 60; i++) r.at(31);
    expect(colorWrites).toBe(0);
  });
});
