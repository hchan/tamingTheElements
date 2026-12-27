// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SIM_VERSION } from '@core/index';
import type { ArenaLaunch } from '../scenes/launch';
import { errorFrame, matchStart, type TestWs } from '../../testing/net/fake-online-service';
import { REMATCH_CAP_BIT, REMATCH_NO_REMATCH } from '../net/ws/rematch-protocol';
import { REMATCH_OFFER_TIMEOUT_MS, REMATCH_TEXT } from './online-rematch';
import { click, frames, play, rig, run, say, shown, type Rig } from './online-quick-kit';
import { resetRestMemory } from './online-quick-model';

const h$ = vi.hoisted(() => ({
  created: [] as Array<{ host: HTMLElement; launch: ArenaLaunch; destroyed: boolean }>,
}));

vi.mock('../boot/phaser-config', () => ({
  createGame: (host: HTMLElement, launch: ArenaLaunch) => {
    let once: (() => void) | undefined;
    const g = {
      host,
      launch,
      destroyed: false,
      destroy() {
        g.destroyed = true;
        queueMicrotask(() => once?.());
      },
      events: { once: (_e: string, fn: () => void) => void (once = fn) },
    };
    h$.created.push(g);
    return g;
  },
}));

beforeEach(() => {
  h$.created.length = 0;
  resetRestMemory();
});
afterEach(() => {
  document.body.replaceChildren();
});

const NOTICE_PEER_OFFERED = Uint8Array.of(0x29, 0);

/** Two matched screens; the first one's match ends (it won) and shows Play again. */
async function ended(caps: number): Promise<{ r: Rig; a: HTMLElement; ws: TestWs }> {
  const r = rig();
  r.h.svc.caps = caps;
  const [a] = await play(r);
  h$.created[0]?.launch.onEnd?.({ winner: 0, activeSlot: 0, capturedIndices: [] });
  await run(r, 100);
  expect(shown(a, 'quickAgain')).toBe(true);
  return { r, a, ws: r.h.svc.sockets[0] as TestWs };
}

describe('Play again with the same opponent (RematchWire)', () => {
  it('without the caps bit Play again just re-queues and sends no 0x28', async () => {
    const { r, a, ws } = await ended(0);
    const queued = frames(ws, 0x10);
    click(a, 'quickAgain');
    await run(r, 100);
    expect(frames(ws, 0x28)).toBe(0);
    expect(frames(ws, 0x10)).toBe(queued + 1);
    r.unmounts.forEach((u) => { u(); });
  });

  it('with the caps bit Play again sends 0x28 and waits; the relay notice then the next MATCH_START starts the match', async () => {
    const { r, a, ws } = await ended(REMATCH_CAP_BIT);
    const queued = frames(ws, 0x10);
    click(a, 'quickAgain');
    await run(r, 100);
    expect(ws.sent.filter((m) => m[0] === 0x28).map((m) => [...m])).toEqual([[0x28, 1]]);
    expect(frames(ws, 0x10)).toBe(queued);
    expect(say(a)).toBe(REMATCH_TEXT.waiting);
    ws.serve(NOTICE_PEER_OFFERED);
    await run(r, 100);
    expect(say(a)).toBe(REMATCH_TEXT.pairing);
    ws.serve(matchStart(0, 9, { simVersion: SIM_VERSION }));
    await run(r, 100);
    expect(shown(a, 'quickReady')).toBe(true);
    expect(frames(ws, 0x10)).toBe(queued);
    r.unmounts.forEach((u) => { u(); });
  });

  it('shows the opponent offer first, and pressing Play again then accepts it', async () => {
    const { r, a, ws } = await ended(REMATCH_CAP_BIT);
    ws.serve(NOTICE_PEER_OFFERED);
    await run(r, 100);
    expect(say(a)).toBe(REMATCH_TEXT.peerOffered);
    expect(frames(ws, 0x28)).toBe(0);
    click(a, 'quickAgain');
    await run(r, 100);
    expect(frames(ws, 0x28)).toBe(1);
    expect(say(a)).toBe(REMATCH_TEXT.pairing);
    r.unmounts.forEach((u) => { u(); });
  });

  it('an unanswered offer re-queues after the timeout and withdraws', async () => {
    const { r, a, ws } = await ended(REMATCH_CAP_BIT);
    const queued = frames(ws, 0x10);
    click(a, 'quickAgain');
    await run(r, REMATCH_OFFER_TIMEOUT_MS + 1500);
    expect(frames(ws, 0x28)).toBe(2); // offer, then withdraw
    expect(frames(ws, 0x10)).toBe(queued + 1);
    r.unmounts.forEach((u) => { u(); });
  });

  it('says why it is looking again when no rematch came, and keeps saying it as the wait grows', async () => {
    const { r, a, ws } = await ended(REMATCH_CAP_BIT);
    click(a, 'quickAgain');
    await run(r, REMATCH_OFFER_TIMEOUT_MS + 1500);
    expect(say(a)).toBe('No rematch this time. Looking for an opponent... 0:03');
    ws.serve(Uint8Array.of(0x12, 0, 5));
    await run(r, 100);
    expect(say(a)).toBe('No rematch this time. Looking for an opponent... 0:05');
    click(a, 'quickCancel');
    click(a, 'quickFind');
    await run(r, 100);
    expect(say(a)).not.toContain('No rematch');
    r.unmounts.forEach((u) => { u(); });
  });

  it('says the opponent left when the relay reports that, instead of only starting a new search', async () => {
    const { r, a, ws } = await ended(REMATCH_CAP_BIT);
    click(a, 'quickAgain');
    await run(r, 100);
    ws.serve(Uint8Array.of(0x29, 2));
    await run(r, 100);
    expect(say(a)).toBe('Your opponent left. Looking for an opponent... 0:03');
    r.unmounts.forEach((u) => { u(); });
  });

  it('the no-rematch ERROR re-queues without failing the screen', async () => {
    const { r, a, ws } = await ended(REMATCH_CAP_BIT);
    const queued = frames(ws, 0x10);
    click(a, 'quickAgain');
    await run(r, 100);
    ws.serve(errorFrame(REMATCH_NO_REMATCH));
    await run(r, 100);
    expect(frames(ws, 0x10)).toBe(queued + 1);
    expect(shown(a, 'quickRetry')).toBe(false);
    r.unmounts.forEach((u) => { u(); });
  });

  it('a redial with a non-resumed WELCOME after the end keeps the result screen', async () => {
    const { r, a, ws } = await ended(0);
    const before = say(a);
    r.h.svc.resumeSessions = false;
    ws.drop(1006);
    await run(r, 5000);
    expect(r.h.svc.sockets.length).toBeGreaterThan(1);
    expect(shown(a, 'quickAgain')).toBe(true);
    expect(say(a)).toBe(before);
    r.unmounts.forEach((u) => { u(); });
  });

  it('a duplicate MATCH_START of the ended match leaves the end line and Play again alone', async () => {
    const { r, a, ws } = await ended(REMATCH_CAP_BIT);
    const before = say(a);
    expect(before).not.toBe('');
    ws.serve(matchStart(0, r.h.svc.matchNo, { simVersion: SIM_VERSION }));
    await run(r, 100);
    expect(say(a)).toBe(before);
    const sent = frames(ws, 0x28);
    click(a, 'quickAgain');
    await run(r, 100);
    expect(frames(ws, 0x28)).toBe(sent + 1);
    r.unmounts.forEach((u) => { u(); });
  });
});
