import type Phaser from 'phaser';
import { beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({ default: {} }));

import { Cmd, EntityFlag, SwapBlock, assistView, characterId, collectCommands, createMatch, createRenderView, step, type Command, type RenderView } from '@core/index';
import { arcadeBot, arcadeSetup } from '../app/arcade-setup';
import { arcadeBarOf, buildSlots, type ActionSlot } from './action-bar';
import { AssistIndicator } from './assist-indicator';

// The real rules against the HUD's words: a Dash or Charge box must not look ready while a Snag root or a stun makes the
// sim refuse it, and the ASSIST chip must not read "ok" outside the fight or while its caller is hit-stunned.

const TEAMS = [0, 1] as const;

type Box = Pick<ActionSlot, 'disabled' | 'note'>;
function boxes(view: RenderView, team: 0 | 1): { dash: Box; charge: Box } | undefined {
  const bar = view.actionBar(team);
  const ar = view.arcade();
  if (!bar || !ar || ar.active(team) < 0) return undefined;
  const slots = buildSlots(bar, undefined, arcadeBarOf(ar, team, false));
  const of = (kind: ActionSlot['kind']): Box => {
    const s = slots.find((x) => x.kind === kind);
    return { disabled: s?.disabled ?? false, note: s?.note ?? '' };
  };
  return { dash: of('dash'), charge: of('charge') };
}

/** The assist chips' words, drawn by the HUD's own painter. */
function chipPainter(): { draw: AssistIndicator['draw']; words: string[] } {
  const words: string[] = [];
  let made = 0;
  const scene = {
    registry: { get: () => undefined },
    scale: { width: 1280, displaySize: { width: 1280 } },
    add: {
      text: () => {
        const i = made++;
        const t: object = new Proxy({ text: '' }, {
          get: (o, k: string) => k === 'text' ? o.text : (...args: unknown[]) => {
            if (k === 'setText') words[i] = o.text = args[0] as string;
            return t;
          },
        });
        return t;
      },
    },
  } as unknown as Phaser.Scene;
  const chips = new AssistIndicator(scene);
  return { draw: chips.draw.bind(chips), words };
}

describe('a Snag rope thrown at the player', () => {
  const shown = new Set<string>();
  const wrong = new Set<string>();
  let refused = 0;
  let accepted = false;

  beforeAll(() => {
    const setup = arcadeSetup({ player: characterId('pax'), enemy: characterId('treenoc'), level: 'easy' }, 7);
    const world = createMatch(setup);
    const view = createRenderView(world);
    let caught = false;
    for (let tick = 0; tick < 900 && !accepted; tick++) {
      const ar = view.arcade();
      if (!ar) break;
      const at: { x: number; y: number }[] = [];
      view.forEachCharacter((c) => { at[c.team] = { x: c.x, y: c.y }; });
      const me = ar.active(0);
      const held = ar.rooted(me) || ar.stunned(me);
      caught ||= ar.rooted(me);
      // The foe walks in and throws; the player waits for the rope, then presses Dash and Charge.
      const gx = (at[0]?.x ?? 0) - (at[1]?.x ?? 0);
      const gy = (at[0]?.y ?? 0) - (at[1]?.y ?? 0);
      const walk: Command = (gx < -150 ? Cmd.left : gx > 150 ? Cmd.right : 0) | (gy < -10 ? Cmd.up : gy > 10 ? Cmd.down : 0);
      const foe: Command = caught ? 0 : walk | (tick % 2 === 0 ? Cmd.primary : 0);
      const press: Command = caught && tick % 2 === 0 ? Cmd.dash | Cmd.charge : 0;
      step(world, [press, foe]);
      const now = view.arcade();
      const b = boxes(view, 0);
      if (!now || !b || !caught) continue;
      if (held && (now.rooted(me) || now.stunned(me))) {
        const why = now.stunned(me) ? 'stunned' : 'rooted';
        refused++;
        if (now.dashIn(me) !== 0 || now.chargeIn(me) !== 0) wrong.add(`the sim started one while ${why}`);
        for (const [kind, box] of Object.entries(b)) {
          shown.add(box.note);
          if (!box.disabled || box.note !== `Can't ${kind}: ${why}`) wrong.add(`${kind} reads "${box.note}" disabled ${String(box.disabled)} while ${why}`);
        }
      } else if (!now.rooted(me) && !now.stunned(me)) accepted = now.dashIn(me) > 0 || now.chargeIn(me) > 0;
    }
  });

  it('holds the player long enough to check, and lets the press through afterwards', () => {
    expect(refused).toBeGreaterThan(20);
    expect(accepted).toBe(true);
  });
  it('shows Dash and Charge as unavailable, with the reason, while the sim refuses them', () => {
    expect([...wrong]).toEqual([]);
    expect([...shown].sort()).toEqual(["Can't charge: rooted", "Can't charge: stunned", "Can't dash: rooted", "Can't dash: stunned"]);
  });
});

describe('the Dash and Charge boxes and the ASSIST chip in whole team fights', () => {
  const seen = { rooted: 0, stunned: 0, free: 0, chipStun: 0, chipWait: 0 };
  const wrong = new Map<string, string>();
  const flag = (what: string, at: string): void => { if (!wrong.has(what)) wrong.set(what, at); };

  beforeAll(() => {
    for (const seed of [7919, 15838]) {
      const setup = arcadeSetup({ player: characterId('wispera'), partner: characterId('treenoc'), enemy: characterId('treenoc'), enemyBench: [characterId('pax')], level: 'hard' }, seed);
      const world = createMatch(setup);
      const view = createRenderView(world);
      const agents = [arcadeBot(setup, 0, 2), arcadeBot(setup, 1, 2)] as const;
      const chips = chipPainter();
      for (let tick = 0; tick < 9000; tick++) {
        step(world, collectCommands(world, agents));
        const ar = view.arcade();
        if (!ar || ar.phase === 4) break;
        const partnerUp = [false, false];
        for (const team of TEAMS) view.forEachCharacter((c) => { if (c.team === team && c.id !== ar.active(team) && (c.flags & (EntityFlag.alive | EntityFlag.dead)) === EntityFlag.alive) partnerUp[team] = true; });
        const assist = assistView(world.state);
        chips.draw(assist, false, partnerUp, [ar.swapBlock(0), ar.swapBlock(1)]);
        for (const team of TEAMS) {
          const at = `seed ${String(seed)} tick ${String(tick)} team ${String(team)}`;
          const id = ar.active(team);
          const b = boxes(view, team);
          if (id < 0 || !b) continue;
          const why = ar.stunned(id) ? 'stunned' : ar.rooted(id) ? 'rooted' : undefined;
          seen[why ?? 'free']++;
          if (b.dash.disabled !== (why !== undefined)) flag(`dash disabled ${String(b.dash.disabled)} while ${why ?? 'free'}`, at);
          const ranged = ar.chargeIn(id) < 0;
          if (b.charge.disabled !== (ranged || why !== undefined)) flag(`charge disabled ${String(b.charge.disabled)} while ${why ?? 'free'}`, at);
          if (ranged && b.charge.note !== 'Melee') flag(`ranged charge reads ${b.charge.note}`, at);

          const v = assist[team];
          if (!v || v.phase !== 0 || v.readyIn > 0 || !partnerUp[team]) continue;
          const bits = ar.swapBlock(team);
          const word = (bits & SwapBlock.wait) !== 0 ? 'WAIT' : (bits & SwapBlock.stun) !== 0 ? 'STUN' : 'ok';
          if (word === 'STUN') seen.chipStun++;
          if (word === 'WAIT') seen.chipWait++;
          if (chips.words[team] !== `ASSIST ${word}`) flag(`chip reads ${chips.words[team] ?? ''} for ${word}`, at);
        }
      }
    }
  }, 60_000);

  it('met every case it is meant to check', () => {
    for (const [name, n] of Object.entries(seen)) expect(n, name).toBeGreaterThan(0);
  });
  it('never shows a box or a chip as ready while the sim would refuse it', () => {
    expect([...wrong]).toEqual([]);
  });
});
