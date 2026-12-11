import { describe, expect, it } from 'vitest';
import { MINION_ROWS } from '../../data/arcade-minions';
import { TrapKind } from '../../data/arcade-traps';
import { characterId } from '../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../flags';
import { now } from '../../sim/clock';
import { createMatch } from '../../sim/match';
import { ARCADE_WORLD_BASE, ArcadeW, TRAP_TABLE, TrapF } from '../../sim/state';
import { skipIntro } from '../../sim/systems/arcade/round-testkit';
import { createObservationView, type TrapView } from '../agent';
import {
  ARCADE_AI_MINION_HP_TITHES, ARCADE_AI_MINION_MAX_PX, ARCADE_AI_MINION_MIN_PX, minionHpAtFloor, minionPlantWanted,
} from './arcade-minion';
import { SETUP } from './arcade-test-kit';

const MAP = { fiara: 1 };
const TITHE = MINION_ROWS[1]?.tithe ?? 0;
const box = (x: number, hp = 1000) => ({ x, y: 300, w: 80, h: 80, hp });
const own: TrapView = { kind: TrapKind.minion, x: 0, y: 0, own: true, armIn: 0, left: 100 };

describe('minionPlantWanted', () => {
  it('plants only with a row, no own minion, hp above the floor and the foe 80-400 px away', () => {
    expect(minionPlantWanted('fiara', box(200), box(360), [], MAP)).toBe(true);
    expect(minionPlantWanted('fiara', box(200), box(200 + ARCADE_AI_MINION_MIN_PX), [], MAP)).toBe(true);
    expect(minionPlantWanted('fiara', box(200), box(200 + ARCADE_AI_MINION_MAX_PX), [], MAP)).toBe(true);
    expect(minionPlantWanted('fiara', box(200), box(200 + ARCADE_AI_MINION_MIN_PX - 1), [], MAP)).toBe(false);
    expect(minionPlantWanted('fiara', box(200), box(200 + ARCADE_AI_MINION_MAX_PX + 1), [], MAP)).toBe(false);
    expect(minionPlantWanted('fiara', box(200), box(360), [own], MAP)).toBe(false);
    expect(minionPlantWanted('fiara', box(200), box(360), [{ ...own, own: false }], MAP)).toBe(true);
    expect(minionPlantWanted('fiara', box(200), box(360), [], {})).toBe(false);
    expect(minionPlantWanted('rokcore', box(200), box(360), [], MAP)).toBe(false);
    expect(minionPlantWanted(undefined, box(200), box(360), [], MAP)).toBe(false);
    expect(minionPlantWanted('fiara', box(200), box(360), [])).toBe(false); // the shipped default map is empty
  });

  it('refuses at or below the hp floor', () => {
    const floor = ARCADE_AI_MINION_HP_TITHES * TITHE;
    expect(minionPlantWanted('fiara', box(200, floor), box(360), [], MAP)).toBe(false);
    expect(minionPlantWanted('fiara', box(200, floor + 1), box(360), [], MAP)).toBe(true);
    expect(minionHpAtFloor('fiara', floor, MAP)).toBe(true);
    expect(minionHpAtFloor('fiara', floor + 1, MAP)).toBe(false);
    expect(minionHpAtFloor('fiara', 1, {})).toBe(false);
  });
});

describe('observation of a minion', () => {
  it('shows an armed minion (negative armAt holds hp) with armIn 0', () => {
    const w = skipIntro(createMatch({
      ...SETUP, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true },
      p1: [{ character: characterId('fiara'), xp: 1 }], p2: [{ character: characterId('rokcore'), xp: 1 }],
    }));
    const s = w.state;
    s.arcade[ARCADE_WORLD_BASE + ArcadeW.stage] = 0;
    const b = ARCADE_WORLD_BASE + TRAP_TABLE;
    s.arcade[b + TrapF.kind] = TrapKind.minion;
    s.arcade[b + TrapF.team] = 1;
    s.arcade[b + TrapF.armAt] = -30;
    s.arcade[b + TrapF.endAt] = now(s) + 100;
    const t = createObservationView(w, 0).arcade?.traps.find((x) => x.kind === TrapKind.minion);
    expect(t).toMatchObject({ own: false, armIn: 0, left: 100 });
  });
});
