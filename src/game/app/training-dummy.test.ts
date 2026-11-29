import { describe, expect, it } from 'vitest';
import type { AgentState, ObservationView } from '../../core';
import { Cmd, NO_COMMAND, ReplayAgent } from '../../core';
import { ClipRecorder, DUMMY_MODES, mirrorCommand, TrainingDummy } from './training-dummy';

interface V { hp?: number; stun?: number; dashIn?: number; selfX?: number; oppX?: number; oppCombo?: number }
function view(o: V = {}): ObservationView {
  const fighter = (id: number, x: number, hp: number) => ({ id, x, y: 0, w: 10, h: 10, hp, maxHp: 1000, flags: 0, alive: true });
  return {
    side: 1, tick: 0, cooldowns: [0, 0], matchSeed: 1,
    self: fighter(1, o.selfX ?? 500, o.hp ?? 1000),
    opponent: fighter(0, o.oppX ?? 100, 1000),
    arcade: { selfStun: o.stun ?? 0, dashIn: o.dashIn ?? 0, oppCombo: o.oppCombo ?? 0 },
  } as unknown as ObservationView;
}

describe('TrainingDummy', () => {
  it('stand never presses anything', () => {
    const d = new TrainingDummy('stand');
    for (let t = 0; t < 5; t++) expect(d.observe(view(), t)).toBe(NO_COMMAND);
  });

  it('guard holds guard every tick, even when hit', () => {
    const d = new TrainingDummy('guard');
    expect(d.observe(view(), 0)).toBe(Cmd.guard);
    expect(d.observe(view({ hp: 900, stun: 10 }), 1)).toBe(Cmd.guard);
  });

  it('guardAfterHit stands until the first hit, then guards for good', () => {
    const d = new TrainingDummy('guardAfterHit');
    expect(d.observe(view(), 0)).toBe(NO_COMMAND);
    expect(d.observe(view(), 1)).toBe(NO_COMMAND);
    expect(d.observe(view({ hp: 950 }), 2)).toBe(Cmd.guard);
    expect(d.observe(view({ hp: 950 }), 3)).toBe(Cmd.guard);
  });

  it('guardAfterHit also reacts to stun alone (a blocked hit)', () => {
    const d = new TrainingDummy('guardAfterHit');
    d.observe(view(), 0);
    expect(d.observe(view({ stun: 5 }), 1)).toBe(Cmd.guard);
  });

  it('setMode forgets the first hit', () => {
    const d = new TrainingDummy('guardAfterHit');
    d.observe(view({ stun: 5 }), 0);
    d.setMode('guardAfterHit');
    expect(d.observe(view(), 1)).toBe(NO_COMMAND);
  });

  it('counter attacks once, on the first free tick after stun', () => {
    const d = new TrainingDummy('counter');
    expect(d.observe(view(), 0)).toBe(NO_COMMAND);
    expect(d.observe(view({ stun: 3 }), 1)).toBe(NO_COMMAND);
    expect(d.observe(view({ stun: 1 }), 2)).toBe(NO_COMMAND);
    expect(d.observe(view(), 3)).toBe(Cmd.primary);
    expect(d.observe(view(), 4)).toBe(NO_COMMAND);
  });

  it('dashAway dashes and walks away from the opponent, on both sides', () => {
    const d = new TrainingDummy('dashAway');
    expect(d.observe(view({ selfX: 500, oppX: 100 }), 0)).toBe(Cmd.dash | Cmd.right);
    expect(d.observe(view({ selfX: 100, oppX: 500 }), 1)).toBe(Cmd.dash | Cmd.left);
    expect(d.observe(view({ selfX: 500, oppX: 100, dashIn: 20 }), 2)).toBe(Cmd.right);
    expect(d.observe(view({ stun: 4 }), 3)).toBe(NO_COMMAND);
  });

  it('playback loops the mirrored clip from its first observed tick', () => {
    const rec = new ClipRecorder(3);
    [Cmd.left, Cmd.primary, Cmd.right, Cmd.up].forEach((c) => { rec.push(c); });
    expect(rec.full).toBe(true);
    const d = new TrainingDummy('playback');
    d.loadClip(rec.clip());
    const out = [100, 101, 102, 103, 104].map((t) => d.observe(view(), t));
    expect(out).toEqual([Cmd.right, Cmd.primary, Cmd.left, Cmd.right, Cmd.primary]);
  });

  it('playback with no clip does nothing; mirrorCommand keeps other bits', () => {
    expect(new TrainingDummy('playback').observe(view(), 0)).toBe(NO_COMMAND);
    expect(mirrorCommand(Cmd.left | Cmd.up | Cmd.dash)).toBe(Cmd.right | Cmd.up | Cmd.dash);
  });

  it('is deterministic: the same observations give the same command stream, also through save/load', () => {
    const script = [view(), view({ hp: 900, stun: 4 }), view({ stun: 1 }), view(), view({ selfX: 50 }), view()];
    for (const mode of DUMMY_MODES) {
      const a = new TrainingDummy(mode);
      const b = new TrainingDummy(mode);
      a.loadClip([Cmd.left, Cmd.up, Cmd.primary]);
      b.loadClip([Cmd.left, Cmd.up, Cmd.primary]);
      const ra = script.map((v, t) => a.observe(v, t));
      const rb = script.map((v, t) => b.observe(v, t));
      expect(ra).toEqual(rb);
      // snapshot after 3 ticks, restore into a fresh dummy: the tail matches
      const c = new TrainingDummy('stand');
      const d = new TrainingDummy(mode);
      d.loadClip([Cmd.left, Cmd.up, Cmd.primary]);
      script.slice(0, 3).forEach((v, t) => d.observe(v, t));
      c.load(JSON.parse(JSON.stringify(d.save())) as AgentState);
      expect(script.slice(3).map((v, t) => c.observe(v, t + 3))).toEqual(script.slice(3).map((v, t) => d.observe(v, t + 3)));
    }
  });

  it('a ghost drives the dummy tick-exact, idles after its end, and clearing restores the mode', () => {
    const d = new TrainingDummy('guard');
    d.setGhost(new ReplayAgent([Cmd.left, Cmd.primary, Cmd.up], 'ghost-p1'));
    expect([0, 1, 2, 3, 4].map((t) => d.observe(view(), t))).toEqual([Cmd.left, Cmd.primary, Cmd.up, NO_COMMAND, NO_COMMAND]);
    d.setGhost(undefined);
    expect(d.getMode()).toBe('guard');
    expect(d.observe(view(), 5)).toBe(Cmd.guard);
  });

  it('load rejects a state of another kind', () => {
    expect(() => { new TrainingDummy().load(null); }).toThrow(TypeError);
    expect(() => { new TrainingDummy().load({ mode: 'nope', clip: [] }); }).toThrow(TypeError);
  });
});
