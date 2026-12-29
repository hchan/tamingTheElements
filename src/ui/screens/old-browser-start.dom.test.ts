// @vitest-environment happy-dom
// Safari before 16 has no form.requestSubmit(): the pick key and the pad must still start the fight.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { change, key, mount, sel } from './arcade-versus-kit';

// happy-dom's own button click calls requestSubmit(button), so only the call with no button (the page's own) is taken away.
const real = Object.getOwnPropertyDescriptor(HTMLFormElement.prototype, 'requestSubmit');
beforeEach(() => {
  const requestSubmit = real?.value as (this: HTMLFormElement, submitter?: HTMLElement | null) => void;
  HTMLFormElement.prototype.requestSubmit = function (this: HTMLFormElement, submitter?: HTMLElement | null): void {
    if (submitter === undefined) throw new TypeError('form.requestSubmit is not a function');
    requestSubmit.call(this, submitter);
  };
});
afterEach(() => {
  if (real) Object.defineProperty(HTMLFormElement.prototype, 'requestSubmit', real);
  document.body.replaceChildren();
});

describe('starting the fight without form.requestSubmit', () => {
  it('starts when both players have picked and are ready', () => {
    const onStart = vi.fn();
    mount(onStart, { size: '1' });
    change(sel('arcadeMode'), 'local');
    change(sel('arcadeSize'), '1');
    for (const code of ['KeyD', 'Space', 'KeyL', 'KeyU', 'Space', 'KeyU']) key(code);
    expect(onStart).toHaveBeenCalledTimes(1);
  });
});
