import { describe, expect, it } from 'vitest';
import { DEFAULT_PICK } from './arcade-pick';
import { TrainingDummy } from './training-dummy';
import { DEFAULT_DUMMY_MODE, trainingLaunch } from './training-setup';

describe('trainingLaunch', () => {
  it('puts a standing TrainingDummy on side 1 and records nothing', () => {
    let given: TrainingDummy | undefined;
    const l = trainingLaunch(DEFAULT_PICK, 7, { onResult: () => undefined, onDummy: (d) => { given = d; } });
    expect(l.enemy).toBeInstanceOf(TrainingDummy);
    expect(l.enemy).toBe(given);
    expect(given?.getMode()).toBe(DEFAULT_DUMMY_MODE);
    expect(DEFAULT_DUMMY_MODE).toBe('stand');
    expect(l.recorder).toBeUndefined();
  });

  it('honours an explicit mode', () => {
    const l = trainingLaunch(DEFAULT_PICK, 7, { onResult: () => undefined, mode: 'guard' });
    expect((l.enemy as TrainingDummy).getMode()).toBe('guard');
  });
});
