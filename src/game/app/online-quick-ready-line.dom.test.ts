// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { peerStatus, type TestWs } from '../../testing/net/fake-online-service';
import { CHECKING_TEXT, MATCHED_TEXT, ONLINE_LINE_MAX, OPPONENT_AWAY_TEXT, resetRestMemory, WAITING_PICK_TEXT } from './online-quick-model';
import { click, FORBIDDEN, q, rig, run, say, type Rig } from './online-quick-kit';

/** The opponent's pick reaches this screen when they press Ready: it says they wait, and never what they picked. */
const READY_LINE = 'Your opponent is ready. Choose your heroes, then press Ready.';

beforeEach(() => { resetRestMemory(); });
afterEach(() => { document.body.replaceChildren(); });

/** Two screens on the hero pick. */
async function paired(): Promise<{ r: Rig; a: HTMLElement; b: HTMLElement }> {
  const r = rig();
  const a = r.mount();
  const b = r.mount();
  click(a, 'quickFind');
  await r.h.flush();
  click(b, 'quickFind');
  await r.h.flush();
  r.h.svc.wire(r.h.svc.sockets[0] as TestWs, r.h.svc.sockets[1] as TestWs);
  await run(r, 100);
  expect([say(a), say(b)]).toEqual([MATCHED_TEXT, MATCHED_TEXT]);
  return { r, a, b };
}

describe('the hero pick when the opponent is ready first', () => {
  it('says they are ready, leaves my picks and keys alone, and goes on as before when I press Ready', async () => {
    const { r, a, b } = await paired();
    const mine = q(b, 'quickRace3') as HTMLSelectElement;
    const hero = q(a, 'quickRace1') as HTMLSelectElement;
    hero.value = 'curomo';
    const before = [1, 2, 3].map((i) => (q(b, `quickRace${String(i)}`) as HTMLSelectElement).value);
    click(a, 'quickReady');
    mine.focus(); // after their click: both screens share this one document
    await run(r, 500);
    expect(say(b)).toBe(READY_LINE);
    expect(say(a)).toBe(WAITING_PICK_TEXT);
    expect([1, 2, 3].map((i) => (q(b, `quickRace${String(i)}`) as HTMLSelectElement).value)).toEqual(before);
    expect(document.activeElement).toBe(mine);
    expect((q(b, 'quickReady') as HTMLButtonElement).disabled).toBe(false);
    click(b, 'quickReady');
    await run(r, 50);
    expect(say(b)).toBe(CHECKING_TEXT);
    expect(READY_LINE.length).toBeLessThanOrEqual(ONLINE_LINE_MAX);
    expect(READY_LINE).not.toMatch(FORBIDDEN);
    r.unmounts.forEach((u) => { u(); });
  });

  it('does not take the keys from a player who is on nothing', async () => {
    const { r, a, b } = await paired();
    click(a, 'quickReady');
    (document.activeElement as HTMLElement | null)?.blur();
    await run(r, 500);
    expect(say(b)).toBe(READY_LINE);
    expect(document.activeElement).toBe(document.body);
    r.unmounts.forEach((u) => { u(); });
  });

  it('does not talk over the away line, and says it once they are back', async () => {
    const { r, a, b } = await paired();
    const ws = r.h.svc.sockets[1] as TestWs;
    ws.serve(peerStatus(1, 0));
    click(a, 'quickReady');
    await run(r, 500);
    expect(say(b)).toBe(OPPONENT_AWAY_TEXT);
    ws.serve(peerStatus(1, 1));
    expect(say(b)).toBe(READY_LINE);
    r.unmounts.forEach((u) => { u(); });
  });
});
