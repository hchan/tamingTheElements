import { describe, expect, it } from 'vitest';
import { characterId, DEFAULT_SIM_FLAGS, HASH_INTERVAL, parseReplay, playReplay, rleDecode, serializeReplay, SIM_VERSION, type MatchSetup } from '@core/index';
import { botScripts, runNetMatch } from './net-match';
import type { LockstepSession } from '@core/index';
import { buildDesyncReport } from '../../game/net/desync-report';

const SETUP: MatchSetup = {
  simVersion: SIM_VERSION,
  seed: 0x5eed,
  flags: DEFAULT_SIM_FLAGS,
  chapter: 1,
  difficulty: 1,
  p1: [{ character: characterId('lavax'), xp: 20 }],
  p2: [{ character: characterId('pax'), xp: 20 }],
};
const LIMIT = 400;
const base = { setup: SETUP, script: botScripts(SETUP, LIMIT + 200), tickLimit: LIMIT, netSeed: 3 } as const;
const NET = { latency: 3, jitter: 2, loss: 0.05, duplicate: 0, reorder: 0.05, reorderDelay: 4 } as const;

describe('desync report', () => {
  it('a healthy rollback match gives a report whose replay member verifies', () => {
    const m = runNetMatch({ ...base, conditions: NET, session: { adaptive: false, rollbackWindow: 8 } });
    const report = buildDesyncReport(SETUP, m.sessions[0]);
    expect(report.kind).toBe('tte-desync-report');
    expect(report.side).toBe(0);
    expect(report.desync).toBeUndefined();
    expect(report.localCheckpoints.length).toBeGreaterThan(3);
    expect(report.replay.header.tickCount).toBeGreaterThanOrEqual(LIMIT - 50);
    expect(rleDecode(report.replay.inputs[0])).toHaveLength(report.replay.header.tickCount);
    expect(playReplay(parseReplay(serializeReplay(report.replay)), SIM_VERSION).ok).toBe(true);
    expect(JSON.parse(JSON.stringify(report))).toEqual(report);
  });

  it('plain lockstep logs the same commands for both sides', () => {
    const m = runNetMatch({ ...base, conditions: NET, session: { adaptive: false } });
    const a = buildDesyncReport(SETUP, m.sessions[0]);
    const b = buildDesyncReport(SETUP, m.sessions[1]);
    expect(a.replay.inputs).toEqual(b.replay.inputs);
    expect(playReplay(a.replay, SIM_VERSION).ok).toBe(true);
  });

  it('a corrupted side reports the desync and its replay diverges at the checkpoint that saw the edit', () => {
    const m = runNetMatch({
      ...base,
      conditions: NET,
      session: { adaptive: false },
      beforeTick: (_w, h) => {
        if (h.sessions[1].simTick === 120 && h.worlds[1].state.hp[0] !== 1) h.worlds[1].state.hp[0] = 1;
      },
    });
    const report = buildDesyncReport(SETUP, m.sessions[1]);
    expect(report.desync?.tick).toBe(150);
    expect(report.desync?.local).not.toBe(report.desync?.remote);
    const v = playReplay(report.replay, SIM_VERSION);
    expect(v.ok).toBe(false);
    expect(v.firstDivergentTick).toBe(150);
  });

  it('an end record goes to the top level and into the replay member, and the replay still verifies', () => {
    const m = runNetMatch({ ...base, conditions: NET, session: { adaptive: false } });
    const end = { reason: 2, detail: 'relay-closed', tick: 123, winner: 0, resultSent: true } as const;
    const report = buildDesyncReport(SETUP, m.sessions[0], end);
    expect(report.end).toEqual(end);
    expect(report.replay.end).toEqual(end);
    expect(playReplay(parseReplay(serializeReplay(report.replay)), SIM_VERSION).ok).toBe(true);
    expect(buildDesyncReport(SETUP, m.sessions[0]).end).toBeUndefined();
  });

  describe('stops at the last consecutive checkpoint', () => {
    type Ev = Parameters<typeof buildDesyncReport>[1];
    const fake = (ticks: readonly number[], logLen: readonly [number, number], simTick: number): Ev => ({
      side: 0,
      desync: undefined,
      stats: {} as LockstepSession['stats'],
      checkpoints: () => ticks.filter((t) => t > 0).map((t) => [t, 1000 + t] as const),
      commandLog: () => [new Array<number>(logLen[0]).fill(0), new Array<number>(logLen[1]).fill(0)] as never,
      simTick,
    });
    const H = HASH_INTERVAL;

    it('a checkpoint missing mid-run ends the replay before the gap', () => {
      const r = buildDesyncReport(SETUP, fake([0, H, 3 * H], [4 * H, 4 * H], 4 * H)).replay;
      expect(r.hashes).toHaveLength(2);
      expect(r.header.tickCount).toBe(H);
      expect(r.finalHash).toBe(r.hashes[1]);
      expect(r.finalHash).toBe(1000 + H);
      expect(rleDecode(r.inputs[0])).toHaveLength(H);
      expect(rleDecode(r.inputs[1])).toHaveLength(H);
    });

    it('simTick below both command logs caps the replay', () => {
      const r = buildDesyncReport(SETUP, fake([0, H, 2 * H, 3 * H], [5 * H, 5 * H], 2 * H + 7)).replay;
      expect(r.hashes).toHaveLength(3);
      expect(r.header.tickCount).toBe(2 * H);
      expect(r.finalHash).toBe(1000 + 2 * H);
      expect(rleDecode(r.inputs[0])).toHaveLength(2 * H);
      expect(rleDecode(r.inputs[1])).toHaveLength(2 * H);
    });

    it('the shorter command log caps the replay', () => {
      const r = buildDesyncReport(SETUP, fake([0, H, 2 * H, 3 * H], [3 * H, H + 3], 9 * H)).replay;
      expect(r.header.tickCount).toBe(H);
      expect(r.hashes).toHaveLength(2);
      expect(rleDecode(r.inputs[1])).toHaveLength(H);
    });
  });
});
