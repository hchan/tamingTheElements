import { describe, expect, it } from 'vitest';
import type { CharacterId } from '@core/index';
import { DEFAULT_PICK } from './arcade-pick';
import { arcadeSetup } from './arcade-setup';
import { joinedPick } from './join-in-screen';

describe('joinedPick', () => {
  it('drops the AI-only handicap so a joined human match is even', () => {
    const p = joinedPick({ ...DEFAULT_PICK, handicap: 'player-up' }, 'fiara' as CharacterId);
    expect(p).not.toHaveProperty('handicap');
    expect(arcadeSetup(p, 1).difficulty).toBe(1);
  });
  it('drops enemy-up too and keeps the local two-player shape', () => {
    const p = joinedPick({ ...DEFAULT_PICK, handicap: 'enemy-up' }, 'fiara' as CharacterId);
    expect(p).not.toHaveProperty('handicap');
    expect(p).toMatchObject({ enemy: 'fiara', local: true, enemyBench: [] });
  });
});
