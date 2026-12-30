import { afterEach, describe, expect, it } from 'vitest';
import { LEAVE_PROMPT_ID, createLeaveClose } from '@game/platform/input/pad-leave-close';

const pad = (b: boolean) => ({ index: 0, axes: [0, 0], buttons: [{ pressed: true }, { pressed: b }] });
const prompt = (): HTMLElement => {
  const p = document.createElement('div');
  p.id = LEAVE_PROMPT_ID;
  document.body.append(p);
  return p;
};
const make = () => {
  const read = createLeaveClose();
  return (p: ReturnType<typeof pad>) => read([p], p)?.buttons.map((b) => b.pressed);
};

describe('createLeaveClose', () => {
  afterEach(() => { document.body.innerHTML = ''; });

  it('keeps the closing B press from the fight until B is let go', () => {
    const read = make();
    read(pad(false));
    const p = prompt();
    expect(read(pad(true))).toEqual([true, false]);
    p.remove();
    expect(read(pad(true))).toEqual([true, false]);
    read(pad(false));
    expect(read(pad(true))).toEqual([true, true]);
  });

  it('leaves a B held before the prompt opened with the fight', () => {
    const read = make();
    read(pad(false));
    expect(read(pad(true))).toEqual([true, true]);
    prompt();
    expect(read(pad(true))).toEqual([true, true]);
  });

  it('does not take a B already down on a pad first seen', () => {
    const read = make();
    prompt();
    expect(read(pad(true))).toEqual([true, true]);
  });

  it('passes a null pad through', () => {
    expect(createLeaveClose()([], null)).toBeNull();
  });
});
