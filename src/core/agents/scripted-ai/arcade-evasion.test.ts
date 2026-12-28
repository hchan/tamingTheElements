import { describe, expect, it } from 'vitest';
import { characterId } from '../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../flags';
import { Cmd } from '../../sim/commands';
import { createMatch } from '../../sim/match';
import { skipIntro } from '../../sim/systems/arcade/round-testkit';
import { ARCADE_E, ARCADE_WORLD_BASE, ArcadeE, ArcadeW } from '../../sim/state';
import { step } from '../../sim/step';
import { createObservationView, type AgentState, type ArcadeView, type FighterView, type ObservationView } from '../agent';
import { getCharacter } from '../../data/characters';
import { collectCommands } from '../agent';
import { SimEventKind } from '../../sim/events';
import { controlledId } from '../../sim/systems/movement';
import { ARCADE_AI_SLIDE_TICKS, ArcadeTactics, snagLane } from './arcade';
import { now } from '../../sim/clock';
import { AI_NORMAL, ZONER } from './arcade-ai';
import { ScriptedAI, scriptedProfileFor } from './index';
import { SETUP, fighter, view } from './arcade-test-kit';

describe('ArcadeTactics: rock avoidance (FUN-DESIGN 2.15)', () => {
  /** A rock 100 px right of a fighter at (200, 340): x 380..480, y 300..500 (centre y 400). An 80 px hero fits past either end. */
  const rock = { x: 380, y: 300, w: 100, h: 200 };
  const near = (rocks: ArcadeView['rocks'], self = fighter(296, 340), opp = fighter(900, 340), tick = 0): ObservationView =>
    view({ rocks }, tick, self, opp);
  const MOVES = Cmd.up | Cmd.down | Cmd.left | Cmd.right;

  it('slides along the rock edge when a move would enter it, keeping the move and taking the nearer free side', () => {
    // Fighter at y 340 (bottom 420): up clears the rock top (300) in 120 px, down its bottom (500) in 160: up.
    // Touching the rock a diagonal would still enter it, so the slide is the other axis alone; farther away it keeps the move.
    const up = new ArcadeTactics(AI_NORMAL, ZONER).apply(near([rock]), Cmd.right);
    expect(up).toBe(Cmd.up);
    // Lower fighter (y 420, bottom 500): the bottom edge is nearer.
    const down = new ArcadeTactics(AI_NORMAL, ZONER).apply(near([rock], fighter(296, 420)), Cmd.right);
    expect(down).toBe(Cmd.down);
    // SIM_VERSION 185: the 60 px above a rock at y 260 is no way round for an 80 px hero, so the nearer side is skipped.
    const narrow = new ArcadeTactics(AI_NORMAL, ZONER).apply(near([{ ...rock, y: 260 }], fighter(296, 300), fighter(900, 300)), Cmd.right);
    expect(narrow).toBe(Cmd.down);
  });

  it('breaks a tie upwards and a horizontal tie to the left, and never stands still against a rock', () => {
    const level = { x: 380, y: 300, w: 100, h: 80 };
    expect(new ArcadeTactics(AI_NORMAL, ZONER).apply(near([level], fighter(296, 300)), Cmd.right) & Cmd.up).toBe(Cmd.up);
    const t = new ArcadeTactics(AI_NORMAL, ZONER);
    expect(t.apply(view({ rocks: [{ x: 300, y: 400, w: 80, h: 100 }] }, 0, fighter(300, 320), fighter(300, 700)), Cmd.down) & Cmd.left).toBe(Cmd.left);
    for (const c of [Cmd.right, Cmd.right | Cmd.up, Cmd.right | Cmd.down]) {
      expect(new ArcadeTactics(AI_NORMAL, ZONER).apply(near([rock]), c) & MOVES).not.toBe(0);
    }
  });

  it('holds the slide for ARCADE_AI_SLIDE_TICKS, whatever the base command says, then decides afresh', () => {
    const t = new ArcadeTactics(AI_NORMAL, ZONER);
    expect(t.apply(near([rock]), Cmd.right)).toBe(Cmd.up);
    expect(t.apply(near([rock], fighter(296, 330), fighter(900, 340), 5), Cmd.down)).toBe(Cmd.up);
    expect(t.apply(near([rock], fighter(296, 330), fighter(900, 340), ARCADE_AI_SLIDE_TICKS), Cmd.down)).toBe(Cmd.down);
  });

  it('leaves the command alone with no rock in the way, for guard and super, inside a rock, and in Classic; a dash into a rock walks round it', () => {
    const t = (): ArcadeTactics => new ArcadeTactics(AI_NORMAL, ZONER);
    expect(t().apply(near([rock]), Cmd.left)).toBe(Cmd.left);
    expect(t().apply(near([rock]), Cmd.up)).toBe(Cmd.up);
    expect(t().apply(near([rock], fighter(150, 340), fighter(1300, 340)), Cmd.right)).toBe(Cmd.right);
    expect(t().apply(near([rock]), Cmd.guard)).toBe(Cmd.guard);
    expect(t().apply(near([rock]), Cmd.right | Cmd.dash)).toBe(Cmd.up); // the dash bit goes and the fighter walks round
    expect(t().apply(near([rock], fighter(400, 340), fighter(1500, 340)), Cmd.right)).toBe(Cmd.right);
    expect(t().apply(near([], fighter(296, 340), fighter(1500, 340)), Cmd.right)).toBe(Cmd.right);
    expect(t().apply(view(undefined), Cmd.right)).toBe(Cmd.right);
  });

  it('repositions instead of shooting into a rock: the attack goes, a slide to a clear line starts', () => {
    const t = new ArcadeTactics(AI_NORMAL, ZONER);
    const cmd = t.apply(near([rock], fighter(200, 340)), Cmd.primary);
    expect(cmd & Cmd.primary).toBe(0);
    expect(cmd & MOVES).not.toBe(0);
    // A clear line fires as before.
    expect(new ArcadeTactics(AI_NORMAL, ZONER).apply(near([rock], fighter(200, 500), fighter(900, 500)), Cmd.secondary)).toBe(Cmd.secondary);
  });

  it('stays clear of the playfield walls: the slide takes the other side when the nearer one has no room', () => {
    const top = { x: 380, y: 200, w: 100, h: 200 };
    const cmd = new ArcadeTactics(AI_NORMAL, ZONER).apply(near([top], fighter(296, 200)), Cmd.right);
    expect(cmd).toBe(Cmd.down);
  });

  it('save() and load() round-trip the slide', () => {
    const a = new ArcadeTactics(AI_NORMAL, ZONER);
    a.apply(near([rock]), Cmd.right);
    const b = new ArcadeTactics(AI_NORMAL, ZONER);
    b.load(JSON.parse(JSON.stringify(a.save())) as AgentState);
    const v = near([rock], fighter(296, 330), fighter(900, 340), 5);
    expect(b.apply(v, Cmd.down)).toBe(a.apply(v, Cmd.down));
    expect(b.save()).toEqual(a.save());
    // An older memory without the slide slots loads as no slide.
    const old = new ArcadeTactics(AI_NORMAL, ZONER);
    old.load({ mem: [-1, 0, -1, 0, 3, 0, 1], rng: null });
    expect(old.apply(near([rock]), Cmd.left)).toBe(Cmd.left);
  });

  it('the observation lists the rocks as fresh plain rectangles, none for an earth fighter or off an earth stage', () => {
    const mk = (race: string): ReturnType<typeof createMatch> => {
      const w = skipIntro(createMatch({ ...SETUP, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, p1: [{ character: characterId(race), xp: 1 }] }));
      w.state.arcade[ARCADE_WORLD_BASE + ArcadeW.stage] = 3;
      w.state.arcade[ARCADE_WORLD_BASE + ArcadeW.patchCount] = 1;
      w.state.arcade.set([400, 300, 100, 100], ARCADE_WORLD_BASE + ArcadeW.patches);
      return w;
    };
    const rocks = createObservationView(mk('sindarosa'), 0).arcade?.rocks;
    expect(rocks).toEqual([{ x: 400, y: 300, w: 100, h: 100 }]);
    expect(createObservationView(mk('rokcore'), 0).arcade?.rocks).toEqual([]);
    const w = mk('sindarosa');
    w.state.arcade[ARCADE_WORLD_BASE + ArcadeW.stage] = 1;
    expect(createObservationView(w, 0).arcade?.rocks).toEqual([]);
    const first = createObservationView(mk('sindarosa'), 0).arcade?.rocks;
    expect(first).not.toBe(createObservationView(mk('sindarosa'), 0).arcade?.rocks);
  });
});

describe('the Arcade AI throws Snag (FUN-DESIGN 2.20, WP-snag)', () => {
  const cmd = Cmd.primary | Cmd.secondary | Cmd.up;
  const ready = { snagSlot: 0, dashIn: 9 };

  it('snagLane faces the opponent along an axis the throw reaches, else 0', () => {
    expect(snagLane(fighter(200, 300), fighter(500, 300))).toBe(Cmd.right);
    expect(snagLane(fighter(500, 300), fighter(200, 320))).toBe(Cmd.left);
    expect(snagLane(fighter(200, 300), fighter(200, 500))).toBe(Cmd.down);
    expect(snagLane(fighter(200, 300), fighter(600, 300))).toBe(0); // a 320 px gap: out of range
    expect(snagLane(fighter(200, 300), fighter(400, 400))).toBe(0); // off both lanes
  });

  it('throws the Snag slot along the lane when ready, the foe free, unguarded, unrooted and not immune', () => {
    const go = (a: Partial<ArcadeView>, cooldowns = [0, 0, 0, 0]): number =>
      new ArcadeTactics(AI_NORMAL, ZONER).apply({ ...view({ ...ready, ...a }, 0, fighter(200, 300), fighter(500, 300)), cooldowns }, cmd);
    expect(go({})).toBe(Cmd.primary | Cmd.right);
    expect(go({ snagSlot: 1 })).toBe(Cmd.secondary | Cmd.right);
    // Not now: the press is stripped (the Classic AI would waste the long cooldown), the rest of the command is kept.
    expect(go({}, [12, 0, 0, 0])).toBe(Cmd.secondary | Cmd.up);
    expect(go({ oppGuarding: true })).toBe(Cmd.secondary | Cmd.up);
    expect(go({ oppRooted: 30 })).toBe(Cmd.secondary | Cmd.up);
    expect(go({ oppRootImmune: 30 })).toBe(Cmd.secondary | Cmd.up);
    expect(go({ snagSlot: 1, oppRootImmune: 30 })).toBe(Cmd.primary | Cmd.up);
    // A hero without Snag keeps the command.
    expect(go({ snagSlot: -1 })).toBe(cmd);
  });

  it('a melee hero closes in on a rooted foe (a Charge from afar); a ranged one does not', () => {
    const go = (a: Partial<ArcadeView>, opp = fighter(330, 300)): number =>
      new ArcadeTactics(AI_NORMAL, ZONER).apply({ ...view({ ...ready, oppRooted: 30, ...a }, 0, fighter(200, 300), opp), cooldowns: [99, 0, 0, 0] }, Cmd.up);
    expect(go({ chargeIn: 40 })).toBe(Cmd.right);
    expect(go({ chargeIn: 0 }, fighter(600, 300))).toBe(Cmd.charge);
    expect(go({ chargeIn: -1 })).toBe(Cmd.up);
  });

  it('overlapped boxes: no throw (the rope starts behind the foe); it steps away to open a gap; a melee hero stops closing in under 100 px (WP-snag-tune)', () => {
    expect(snagLane(fighter(200, 300), fighter(230, 310))).toBe(0);
    const go = (a: Partial<ArcadeView>, opp: FighterView, x = 200): number =>
      new ArcadeTactics(AI_NORMAL, ZONER).apply({ ...view({ ...ready, ...a }, 0, fighter(x, 300), opp), cooldowns: [0, 0, 0, 0] }, Cmd.up);
    expect(go({}, fighter(230, 310))).toBe(Cmd.left); // the foe is on the right: back off to the left
    expect(go({}, fighter(170, 310))).toBe(Cmd.right);
    expect(go({ oppRooted: 30, chargeIn: 40, snagSlot: -1 }, fighter(270, 300))).toBe(Cmd.up); // 70 px: close enough, keeps its command
  });

  it('the view carries the Snag slot and the foe guard, root and immunity; a scripted Treenoc roots an idle foe', () => {
    const world = skipIntro(createMatch({
      ...SETUP, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true },
      p1: [{ character: characterId('treenoc'), xp: 1 }], p2: [{ character: characterId('pax'), xp: 1 }],
    }));
    const s = world.state;
    expect(createObservationView(world, 0).arcade?.snagSlot).toBe(0);
    expect(createObservationView(world, 1).arcade?.snagSlot).toBe(-1);
    const profile = scriptedProfileFor(getCharacter(characterId('treenoc')), getCharacter(characterId('pax')));
    const agent = new ScriptedAI(profile, { id: 'ai', level: AI_NORMAL, personality: ZONER });
    const idle = { id: 'idle', observe: () => 0, save: () => null, load: () => undefined };
    let rooted = 0;
    for (let i = 0; i < 600 && rooted === 0; i++) {
      for (const e of step(world, collectCommands(world, [agent, idle]))) if (e.kind === SimEventKind.snag && e['reason'] === 0) rooted++;
    }
    expect(rooted).toBe(1);
    const a = createObservationView(world, 0).arcade;
    expect(a?.oppRooted).toBe(59);
    expect(a?.oppRootImmune).toBe(0);
    const opp = controlledId(world, 1);
    s.arcade[opp * ARCADE_E + ArcadeE.blockUntil] = now(s) + 5;
    expect(createObservationView(world, 0).arcade?.oppGuarding).toBe(true);
  });
});
