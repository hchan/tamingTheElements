// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ArenaLaunch } from '../scenes/launch';
import { attachRelayCore } from '../../testing/net/relay-core-service';
import type { TestWs } from '../../testing/net/fake-online-service';
import { click, rig, run, say, sessionWith, shown } from './online-quick-kit';
import { resetRestMemory } from './online-quick-model';

const h$ = vi.hoisted(() => ({ created: [] as Array<{ launch: ArenaLaunch }> }));

vi.mock('../boot/phaser-config', () => ({
  createGame: (_host: HTMLElement, launch: ArenaLaunch) => {
    let once: (() => void) | undefined;
    h$.created.push({ launch });
    return { destroy: () => { queueMicrotask(() => once?.()); }, events: { once: (_e: string, fn: () => void) => void (once = fn) } };
  },
}));

beforeEach(() => {
  h$.created.length = 0;
  resetRestMemory();
});
afterEach(() => {
  document.body.replaceChildren();
});

/** `back` lets A's redial through, half a second after the match completed without it. */
async function lostAnswer(back: (svc: { refuseSockets: number }) => void = (svc) => { svc.refuseSockets = 0; }) {
  const r = rig();
  const relay = attachRelayCore(r.h.svc, r.h.clock, { chat: true, rematch: true });
  const a = r.mount();
  const b = r.mount();
  click(a, 'quickFind');
  await r.h.flush();
  click(b, 'quickFind');
  await run(r, 200);
  click(a, 'quickReady');
  click(b, 'quickReady');
  await run(r, 3000);
  const end = (i: number): void => {
    h$.created[i]?.launch.net?.onStatus?.('running', sessionWith(111, { setPeerAway: () => undefined } as never) as never);
    h$.created[i]?.launch.onEnd?.({ winner: 0, activeSlot: 0, capturedIndices: [] });
  };
  end(0);
  await run(r, 100);
  // A's link dies; B's result completes the match while A is away, so A's answer is lost.
  r.h.svc.refuseSockets = 1000;
  (r.h.svc.sockets[0] as TestWs).drop(1006);
  await relay.drop(0);
  Object.assign(r.h.svc.sockets[0] as TestWs, { emit: () => undefined }); // nothing reaches a dead link
  end(1);
  await run(r, 500);
  back(r.h.svc);
  await run(r, 8000);
  return { r, a };
}

describe('the result answer is lost with the link', () => {
  it('keeps the result card after the redial', async () => {
    const { r, a } = await lostAnswer();
    expect(say(a)).toContain('You won the match!');
    expect(shown(a, 'quickAgain')).toBe(true);
    r.unmounts.forEach((u) => { u(); });
  });

  it('Play again then starts a new search', async () => {
    const { r, a } = await lostAnswer();
    click(a, 'quickAgain');
    await run(r, 20_000);
    expect(say(a)).toContain('Looking for an opponent');
    r.unmounts.forEach((u) => { u(); });
  });

  it('Play again pressed while the link is still down ends in a search', async () => {
    const { r, a } = await lostAnswer(() => undefined);
    click(a, 'quickAgain');
    r.h.svc.refuseSockets = 0;
    await run(r, 20_000);
    expect(say(a)).toContain('Looking for an opponent');
    r.unmounts.forEach((u) => { u(); });
  });
});
