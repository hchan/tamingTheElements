// @vitest-environment happy-dom
import { startInputDelay } from '../net/online-tuning';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ArenaLaunch } from '../scenes/launch';
import { SIM_VERSION } from '@core/index';
import { errorFrame, matchStart, peerStatus, type TestWs } from '../../testing/net/fake-online-service';
import { FORBIDDEN, click, frames, q, rig, run, play, say, sessionWith, shown } from './online-quick-kit';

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

import { expectTabWraps } from '@ui/tab-wrap-kit';
import { resetRestMemory } from './online-quick-model';
import { QUICK_BACK_ID, QUICK_FAILURE_ID, QUICK_STATUS_ID } from './online-quick-view';

beforeEach(() => {
  h$.created.length = 0;
  resetRestMemory();
});
afterEach(() => {
  document.body.replaceChildren();
});

describe('quick match screen', () => {
  it('Tab wraps inside the screen', () => {
    const r = rig();
    expectTabWraps(r.mount());
    r.unmounts.forEach((u) => { u(); });
  });

  it('the screen shows a Chat setting that saves the choice', () => {
    const r = rig();
    const n = r.mount();
    const sel = n.querySelector<HTMLSelectElement>('#quickChatMode');
    expect(sel).not.toBeNull();
    expect(sel?.value).toBe('everyone');
    r.unmounts.forEach((u) => { u(); });
  });

  it('Find connects and queues; Cancel leaves the queue and closes', async () => {
    const r = rig();
    const n = r.mount();
    expect(shown(n, 'quickFind')).toBe(true);
    click(n, 'quickFind');
    await r.h.flush();
    const ws = r.h.svc.sockets[0] as TestWs;
    expect(frames(ws, 0x10)).toBe(1);
    expect(shown(n, 'quickCancel')).toBe(true);
    expect(shown(n, 'quickFind')).toBe(false);
    click(n, 'quickCancel');
    expect(frames(ws, 0x11)).toBe(1);
    expect(ws.readyState).toBe(3);
    expect(shown(n, 'quickFind')).toBe(true);
    r.unmounts.forEach((u) => { u(); });
  });

  it('two screens play with the announced timing', async () => {
    const r = rig();
    r.h.svc.inputDelay = 3;
    r.h.svc.batchEvery = 2;
    await play(r);
    expect(h$.created).toHaveLength(2);
    const [x, y] = h$.created;
    expect(x?.launch.setup).toEqual(y?.launch.setup);
    expect([x?.launch.net?.side, y?.launch.net?.side]).toEqual([0, 1]);
    expect(x?.launch.net?.match).toBe(1);
    expect(x?.launch.net?.inputDelay).toBe(startInputDelay(3));
    expect(y?.launch.net?.batchEvery).toBe(2);
    expect(x?.launch.net?.input).toBe(r.clients[0]?.transport);
    expect(y?.launch.net?.input).toBe(r.clients[1]?.transport);
    r.unmounts.forEach((u) => { u(); });
  });

  it('a service that is resting shows it, hides Find, and a remount asks nothing', async () => {
    const r = rig();
    r.h.svc.httpStatus = 503;
    r.h.svc.httpRetry = 30;
    const n = r.mount();
    click(n, 'quickFind');
    await r.h.flush();
    expect(shown(n, 'quickFind')).toBe(false);
    expect(shown(n, QUICK_BACK_ID)).toBe(true);
    const fetched = r.h.svc.fetched.length;
    r.unmounts.forEach((u) => { u(); });
    const again = r.mount();
    expect(shown(again, 'quickFind')).toBe(false);
    expect(say(again)).not.toBe('');
    expect(r.h.svc.fetched).toHaveLength(fetched);
    r.unmounts.forEach((u) => { u(); });
  });

  it('a resting notice while queued shows resting', async () => {
    const r = rig();
    const n = r.mount();
    click(n, 'quickFind');
    await r.h.flush();
    (r.h.svc.sockets[0] as TestWs).serve(errorFrame(0x0b, 30));
    await r.h.flush();
    expect(shown(n, 'quickFind')).toBe(false);
    expect(shown(n, QUICK_BACK_ID)).toBe(true);
    expect(shown(n, 'quickCancel')).toBe(false);
    r.unmounts.forEach((u) => { u(); });
  });

  it('in a match the controls fold into the menu icon, which opens and closes the panel', async () => {
    const r = rig();
    const [a] = await play(r);
    const page = a.matches('.onlineQuick') ? a : (a.querySelector('.onlineQuick') as HTMLElement);
    const icon = q(a, 'quickMenu') as HTMLButtonElement;
    expect(icon.hidden).toBe(false);
    expect(page.querySelector('.onlineIntro')?.hasAttribute('hidden')).toBe(true); // nothing above the arena
    expect(page.classList.contains('panelOpen')).toBe(false);
    icon.click();
    expect(page.classList.contains('panelOpen')).toBe(true);
    expect(icon.getAttribute('aria-expanded')).toBe('true');
    icon.click();
    expect(page.classList.contains('panelOpen')).toBe(false);
    r.unmounts.forEach((u) => { u(); });
  });

  it('a resting notice during play waits for the end of the match', async () => {
    const r = rig();
    const [a] = await play(r);
    (r.h.svc.sockets[0] as TestWs).serve(errorFrame(0x0b, 30));
    await r.h.flush();
    expect(h$.created[0]?.destroyed).toBe(false);
    expect(shown(a, 'quickLeave')).toBe(true);
    h$.created[0]?.launch.onEnd?.({ winner: 0, rounds: [2, 1] } as never);
    await r.h.flush();
    expect(shown(a, 'quickFind')).toBe(false);
    expect(shown(a, 'quickAgain')).toBe(false);
    r.unmounts.forEach((u) => { u(); });
  });

  it('a resting notice of a match the opponent left does not end a later match on the resting screen', async () => {
    const r = rig();
    const [a] = await play(r);
    const ws = r.h.svc.sockets[0] as TestWs;
    ws.serve(errorFrame(0x0b, 30));
    await r.h.flush();
    ws.serve(peerStatus(1, 2)); // the opponent leaves before the match reaches its end
    await r.h.flush();
    r.unmounts[1]?.();
    await run(r, 31_000); // the rest is over
    const c = r.mount();
    click(a, 'quickAgain');
    await r.h.flush();
    click(c, 'quickFind');
    await r.h.flush();
    r.h.svc.wire(ws, r.h.svc.sockets.at(-1) as TestWs);
    await run(r, 100);
    click(a, 'quickReady');
    click(c, 'quickReady');
    await run(r, 3000);
    h$.created[2]?.launch.onEnd?.({ winner: 0, rounds: [2, 1] } as never);
    await r.h.flush();
    expect(shown(a, 'quickAgain')).toBe(true);
    r.unmounts.forEach((u) => { u(); });
  });

  it('a service on another protocol version asks for a reload', async () => {
    const r = rig();
    r.h.svc.serverVer = 99;
    const n = r.mount();
    click(n, 'quickFind');
    await r.h.flush();
    expect(shown(n, 'quickReload')).toBe(true);
    expect(shown(n, 'quickRetry')).toBe(false);
    r.unmounts.forEach((u) => { u(); });
  });

  it('a MATCH_START with another sim version starts no game', async () => {
    const r = rig();
    const n = r.mount();
    click(n, 'quickFind');
    await r.h.flush();
    (r.h.svc.sockets[0] as TestWs).serve(matchStart(0, 1, { simVersion: SIM_VERSION + 1 }));
    await run(r, 200);
    expect(h$.created).toHaveLength(0);
    expect(shown(n, 'quickReload')).toBe(true);
    r.unmounts.forEach((u) => { u(); });
  });

  it('an invalid input delay starts no game', async () => {
    const r = rig();
    const n = r.mount();
    click(n, 'quickFind');
    await r.h.flush();
    (r.h.svc.sockets[0] as TestWs).serve(matchStart(0, 1, { inputDelay: 99, simVersion: SIM_VERSION }));
    await run(r, 200);
    expect(h$.created).toHaveLength(0);
    expect(shown(n, 'quickRetry')).toBe(true);
    r.unmounts.forEach((u) => { u(); });
  });

  it('busy offers Try again on the same socket', async () => {
    const r = rig();
    const n = r.mount();
    click(n, 'quickFind');
    await r.h.flush();
    const ws = r.h.svc.sockets[0] as TestWs;
    ws.serve(errorFrame(8));
    await r.h.flush();
    expect(shown(n, 'quickRetry')).toBe(true);
    click(n, 'quickRetry');
    await r.h.flush();
    expect(r.h.svc.sockets).toHaveLength(1);
    expect(frames(ws, 0x10)).toBe(2);
    r.unmounts.forEach((u) => { u(); });
  });

  it('a failure shows once: the alert box, not also the status line', async () => {
    const r = rig();
    r.h.svc.refuseSockets = 2;
    const n = r.mount();
    click(n, 'quickFind');
    await r.h.flush();
    expect(shown(n, QUICK_FAILURE_ID)).toBe(true);
    expect(q(n, QUICK_FAILURE_ID).textContent).not.toBe('');
    expect(shown(n, QUICK_STATUS_ID)).toBe(false);
    click(n, 'quickRetry');
    await r.h.flush();
    expect(shown(n, QUICK_FAILURE_ID)).toBe(false);
    expect(shown(n, QUICK_STATUS_ID)).toBe(true);
    r.unmounts.forEach((u) => { u(); });
  });

  it('a refused socket fails, and Try again reaches the queue', async () => {
    const r = rig();
    r.h.svc.refuseSockets = 2;
    const n = r.mount();
    click(n, 'quickFind');
    await r.h.flush();
    expect(shown(n, 'quickRetry')).toBe(true);
    click(n, 'quickRetry');
    await r.h.flush();
    expect(shown(n, 'quickCancel')).toBe(true);
    expect(frames(r.h.svc.sockets.at(-1) as TestWs, 0x10)).toBe(1);
    r.unmounts.forEach((u) => { u(); });
  });

  it('a dropped socket while queued reconnects and queues again', async () => {
    const r = rig();
    r.h.svc.resumeSessions = false;
    const n = r.mount();
    click(n, 'quickFind');
    await r.h.flush();
    (r.h.svc.sockets[0] as TestWs).drop(1006);
    await r.h.flush();
    expect(say(n)).not.toBe('');
    await run(r, 5000);
    expect(r.h.svc.sockets.length).toBeGreaterThan(1);
    expect(frames(r.h.svc.sockets.at(-1) as TestWs, 0x10)).toBe(1);
    expect(shown(n, 'quickCancel')).toBe(true);
    r.unmounts.forEach((u) => { u(); });
  });

  it('the opponent leaving during play ends the match and stops the game', async () => {
    const r = rig();
    const [a] = await play(r);
    (r.h.svc.sockets[0] as TestWs).serve(peerStatus(1, 2));
    await r.h.flush();
    expect(h$.created[0]?.destroyed).toBe(true);
    expect(shown(a, 'quickAgain')).toBe(true);
    r.unmounts.forEach((u) => { u(); });
  });

  it('peer disconnected and back are passed to the session; one before the first status applies on it', async () => {
    const r = rig();
    await play(r);
    const ws = r.h.svc.sockets[0] as TestWs;
    const setPeerAway = vi.fn();
    const sess = { ...sessionWith(1), setPeerAway } as never;
    ws.serve(peerStatus(1, 0)); // away before the arena reported any status
    await r.h.flush();
    expect(setPeerAway).not.toHaveBeenCalled();
    h$.created[0]?.launch.net?.onStatus?.('running', sess);
    expect(setPeerAway.mock.calls).toEqual([[true]]);
    ws.serve(peerStatus(1, 1));
    await r.h.flush();
    expect(setPeerAway.mock.calls).toEqual([[true], [false]]);
    ws.serve(peerStatus(1, 0));
    await r.h.flush();
    expect(setPeerAway.mock.calls.at(-1)).toEqual([true]);
    r.unmounts.forEach((u) => { u(); });
  });

  it('a gateway notice after the match ended leaves the end line', async () => {
    const r = rig();
    const [a] = await play(r);
    const ws = r.h.svc.sockets[0] as TestWs;
    ws.serve(peerStatus(1, 2));
    await r.h.flush();
    const end = q(a, QUICK_STATUS_ID).textContent;
    ws.emit('message', { data: '{"message": "Too Many Requests"}' });
    await r.h.flush();
    expect(q(a, QUICK_STATUS_ID).textContent).toBe(end);
    r.unmounts.forEach((u) => { u(); });
  });

  it('a resumed reconnect starts no second game', async () => {
    const r = rig();
    await play(r);
    (r.h.svc.sockets[0] as TestWs).drop(1006);
    await run(r, 5000);
    expect(h$.created).toHaveLength(2);
    expect(h$.created[0]?.destroyed).toBe(false);
    r.unmounts.forEach((u) => { u(); });
  });

  it('leaving while still connecting sends no queue request', async () => {
    const r = rig();
    const n = r.mount();
    click(n, 'quickFind');
    r.unmounts.forEach((u) => { u(); });
    await r.h.flush();
    expect(r.h.svc.sockets.every((s) => frames(s, 0x10) === 0)).toBe(true);
    expect(n.isConnected).toBe(true);
    expect(n.querySelector('#quickFind')).toBeNull();
  });

  it('leaving during play stops the game and closes normally', async () => {
    const r = rig();
    await play(r);
    r.unmounts[0]?.();
    await r.h.flush();
    expect(h$.created[0]?.destroyed).toBe(true);
    expect((r.h.svc.sockets[0] as TestWs).readyState).toBe(3);
    r.unmounts.forEach((u) => { u(); });
  });

  it('has a gold primary with a subline, quiet Cancel and Leave, and one Back link', () => {
    const r = rig();
    const n = r.mount();
    expect(n.querySelector('.menuPage.onlineScreen')).not.toBeNull();
    const find = q(n, 'quickFind');
    expect(find.getAttribute('aria-label')).toBe('Find an opponent');
    expect(find.dataset.sub).toMatch(/\S/);
    const sub = n.querySelector(`#${find.getAttribute('aria-describedby') ?? 'none'}`);
    expect(sub?.textContent).toBe(find.dataset.sub);
    expect(find.classList.contains('onlinePrimary')).toBe(true);
    expect(q(n, 'quickCancel').classList.contains('onlineQuiet')).toBe(true);
    expect(q(n, 'quickLeave').classList.contains('onlineQuiet')).toBe(true);
    const back = n.querySelector('a.menuLink');
    expect(back?.getAttribute('href')).toBe('#main');
    expect(n.querySelectorAll('a.menuLink')).toHaveLength(1);
    for (const b of n.querySelectorAll<HTMLElement>('[data-sub]')) expect(b.dataset.sub).not.toMatch(FORBIDDEN);
    r.unmounts.forEach((u) => { u(); });
  });

  it('never shows the words players must not see', async () => {
    const r = rig();
    const [a] = await play(r);
    expect(a.textContent).not.toMatch(FORBIDDEN);
    (r.h.svc.sockets[0] as TestWs).serve(peerStatus(1, 0));
    await r.h.flush();
    expect(a.textContent).not.toMatch(FORBIDDEN);
    const n = r.mount();
    click(n, 'quickFind');
    await r.h.flush();
    (r.h.svc.sockets.at(-1) as TestWs).serve(errorFrame(8));
    await r.h.flush();
    expect(n.textContent).not.toMatch(FORBIDDEN);
    r.unmounts.forEach((u) => { u(); });
  });
});
