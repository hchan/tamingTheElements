import { describe, expect, it } from 'vitest';
import { Cmd, cmdAxisX, cmdAxisY } from '../../sim/commands';
import { chooseMovement, MovementState, SAME_POSITION_CHECK_TICKS, EDGE_UNSTICK_TICKS, STUCK_LIMIT, type Box } from './movement';

/** Mutation-survivor pins for movement.ts: edge-unstick thresholds, tie directions, wall flags, timer lengths. */

const SELF: Box = { x: 500, y: 300, w: 80, h: 80 };
const tgt = (dx: number, dy: number): Box => ({ x: SELF.x + dx, y: SELF.y + dy, w: 80, h: 80 });

/** Two consecutive away calls, the first reporting a wall on the given axes, so the second sees "blocked". */
function blockedState(dx: number, dy: number, wallX: boolean, wallY: boolean): MovementState {
  const st = new MovementState();
  const first = st.moveAway(0, SELF, tgt(dx, dy));
  st.noteSent(first & 0, wallX, wallY);
  st.moveAway(1, SELF, tgt(dx, dy));
  return st;
}

describe('edge unstick distance gate (target width/height times three)', () => {
  it('x: blocked at 239 triggers, exactly 240 does not', () => {
    expect(blockedState(239, 1000, true, false).moveAwayX).toBe('e');
    expect(blockedState(240, 1000, true, false).moveAwayX).toBeNull();
  });

  it('x: uses three widths, not two (dx = 200 still triggers)', () => {
    expect(blockedState(200, 1000, true, false).moveAwayX).toBe('e');
  });

  it('y: blocked at 239 triggers, exactly 240 does not', () => {
    expect(blockedState(1000, 239, false, true).moveAwayY).toBe('s');
    expect(blockedState(1000, 240, false, true).moveAwayY).toBeNull();
  });

  it('the gate reads the target width on x and the target height on y', () => {
    const st = new MovementState();
    const target: Box = { x: SELF.x + 150, y: SELF.y + 150, w: 40, h: 80 };
    st.noteSent(st.moveAway(0, SELF, target) & 0, true, true);
    st.moveAway(1, SELF, target);
    // x: 150 >= 40 * 3 (no override); y: 150 < 80 * 3 (override).
    expect(st.moveAwayX).toBeNull();
    expect(st.moveAwayY).toBe('s');
  });
});

describe('wall flags alone mark an axis blocked', () => {
  it('a wall on x with nothing sent on x overrides x only', () => {
    const st = blockedState(100, 1000, true, false);
    expect(st.moveAwayX).toBe('e');
    expect(st.moveAwayY).toBeNull();
  });

  it('a wall on y with nothing sent on y overrides y only', () => {
    const st = blockedState(1000, 100, false, true);
    expect(st.moveAwayY).toBe('s');
    expect(st.moveAwayX).toBeNull();
  });

  it('blocked is only read from the previous tick: a second call in the same tick sees nothing', () => {
    const st = new MovementState();
    st.moveAway(5, SELF, tgt(100, 100));
    st.noteSent(0, true, true);
    st.moveAway(5, SELF, tgt(100, 100));
    expect(st.moveAwayX).toBeNull();
    expect(st.moveAwayY).toBeNull();
    // and a gap of more than one tick is stale too
    st.moveAway(9, SELF, tgt(100, 100));
    expect(st.moveAwayX).toBeNull();
  });

  it('an already active override is not re-armed (no second timer)', () => {
    const st = blockedState(100, 1000, true, false);
    const timers = st.pendingDelaysMs().length;
    st.noteSent(0, true, false);
    st.moveAway(2, SELF, tgt(100, 1000));
    expect(st.pendingDelaysMs()).toHaveLength(timers);
  });

  it('an active y override is not re-armed either', () => {
    const st = blockedState(1000, 100, false, true);
    const timers = st.pendingDelaysMs().length;
    st.noteSent(0, false, true);
    st.moveAway(2, SELF, tgt(1000, 100));
    expect(st.pendingDelaysMs()).toHaveLength(timers);
  });
});

describe('ties resolve to the legacy side', () => {
  it('moveAway on equal x steps right, on equal y steps down', () => {
    const cmd = new MovementState().moveAway(0, SELF, tgt(0, 0));
    expect(cmdAxisX(cmd)).toBe(1);
    expect(cmdAxisY(cmd)).toBe(1);
  });

  it('moveAway steps away from a target that is right/below (left, up)', () => {
    const cmd = new MovementState().moveAway(0, SELF, tgt(10, 10));
    expect(cmd & Cmd.left).toBe(Cmd.left);
    expect(cmd & Cmd.up).toBe(Cmd.up);
  });

  it('an x edge override at equal x picks west', () => {
    const st = blockedState(0, 1000, true, false);
    expect(st.moveAwayX).toBe('w');
  });

  it('a y edge override at equal y picks north', () => {
    const st = blockedState(1000, 0, false, true);
    expect(st.moveAwayY).toBe('n');
  });

  it('moveTowards with equal x and y steps up-left (base -1)', () => {
    const cmd = new MovementState().moveTowards(0, SELF, tgt(0, 0), 7, () => 1);
    expect(cmdAxisX(cmd)).toBe(-1);
    expect(cmdAxisY(cmd)).toBe(-1);
  });
});

describe('stuck escape', () => {
  function stuck(dy: number): MovementState {
    const st = new MovementState();
    let tick = 0;
    for (let i = 0; i < STUCK_LIMIT; i++) {
      st.moveAway(tick, SELF, tgt(1000, dy));
      st.advance(tick + SAME_POSITION_CHECK_TICKS, SELF, tgt(1000, dy));
      tick += SAME_POSITION_CHECK_TICKS + 1;
    }
    return st;
  }

  it('after the fifth identical position the y escape fires and the count resets', () => {
    const st = stuck(50);
    expect(st.moveAwayY).toBe('s');
    expect(st.samePositionCount).toBe(0);
  });

  it('a target on the same y escapes north', () => {
    expect(stuck(0).moveAwayY).toBe('n');
    expect(stuck(-50).moveAwayY).toBe('n');
  });

  it('a differing position resets nothing but also does not count', () => {
    const st = new MovementState();
    st.moveAway(0, SELF, tgt(1000, 0));
    st.advance(SAME_POSITION_CHECK_TICKS, { x: SELF.x + 1, y: SELF.y }, tgt(1000, 0));
    expect(st.samePositionCount).toBe(0);
    st.moveAway(SAME_POSITION_CHECK_TICKS + 1, SELF, tgt(1000, 0));
    st.advance(2 * SAME_POSITION_CHECK_TICKS + 1, { x: SELF.x, y: SELF.y + 1 }, tgt(1000, 0));
    expect(st.samePositionCount).toBe(0);
  });
});

describe('timer lengths', () => {
  it('edge overrides clear after the unstick delay, the check fires after the position delay', () => {
    const st = blockedState(100, 100, true, true);
    const delays = st.pendingDelaysMs();
    expect(delays).toEqual([SAME_POSITION_CHECK_TICKS * 20, EDGE_UNSTICK_TICKS * 20, EDGE_UNSTICK_TICKS * 20]);
    // the x override armed at tick 1 clears at 1 + EDGE_UNSTICK_TICKS, not earlier
    st.advance(EDGE_UNSTICK_TICKS, SELF, tgt(100, 100));
    expect(st.moveAwayX).toBe('e');
    st.advance(1 + EDGE_UNSTICK_TICKS, SELF, tgt(100, 100));
    expect(st.moveAwayX).toBeNull();
    expect(st.moveAwayY).toBeNull();
  });

  it('a timer due exactly on the tick fires on that tick', () => {
    const st = new MovementState();
    st.moveAway(0, SELF, tgt(1000, 0));
    expect(st.checkActive).toBe(true);
    st.advance(SAME_POSITION_CHECK_TICKS - 1, SELF, tgt(1000, 0));
    expect(st.checkActive).toBe(true);
    st.advance(SAME_POSITION_CHECK_TICKS, SELF, tgt(1000, 0));
    expect(st.checkActive).toBe(false);
    expect(st.samePositionCount).toBe(1);
  });
});

describe('chooseMovement edges', () => {
  it('a melee primary keeps walking towards unless a melee target and not ready', () => {
    expect(chooseMovement({ primary: 'melee', selfMelee: true, targetMelee: false, ready: false })).toBe('towards');
    expect(chooseMovement({ primary: 'melee', selfMelee: true, targetMelee: true, ready: true })).toBe('towards');
    expect(chooseMovement({ primary: 'melee', selfMelee: true, targetMelee: true, ready: false })).toBe('away');
  });

  it('a ranged melee-capable self closes in even against a melee target', () => {
    expect(chooseMovement({ primary: 'range', selfMelee: true, targetMelee: true, ready: true })).toBe('towards');
  });
});

describe('save/load', () => {
  it('round-trips wall flags, y override and timers', () => {
    const st = blockedState(100, 100, true, true);
    expect(st.save()).toMatchObject({ wallX: true, wallY: true, moveAwayX: 'e', moveAwayY: 's' });
    const copy = new MovementState();
    copy.load(st.save());
    expect(copy.save()).toEqual(st.save());
    expect(copy.moveAwayY).toBe('s');
    expect(copy.pendingDelaysMs()).toEqual(st.pendingDelaysMs());
  });
});
