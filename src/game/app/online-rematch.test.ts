import { describe, expect, it } from 'vitest';
import {
  REMATCH_OFFER_TIMEOUT_MS, REMATCH_PAIR_TIMEOUT_MS, REMATCH_TEXT, RematchFlow, rematchLine,
  type RematchState, type RematchTransport,
} from './online-rematch';

function setup(sendOk = true) {
  const log: string[] = [];
  const net: RematchTransport = { sendOffer: () => { log.push('offer'); return sendOk; }, sendWithdraw: () => { log.push('withdraw'); } };
  const seen: RematchState[] = [];
  const flow = new RematchFlow(net, (s) => seen.push(s));
  return { flow, log, seen };
}

describe('online rematch state machine', () => {
  it('both press Again (me first) -> pairing -> started', () => {
    const { flow, log } = setup();
    flow.feed({ kind: 'again' }, 0);
    expect(flow.state.phase).toBe('offered');
    flow.feed({ kind: 'peerOffer' }, 1000);
    expect(flow.state.phase).toBe('pairing');
    flow.feed({ kind: 'matchStart' }, 1500);
    expect(flow.state.phase).toBe('started');
    expect(log).toEqual(['offer']);
  });

  it('opponent presses first: offer shown, my Again accepts', () => {
    const { flow, log } = setup();
    flow.feed({ kind: 'peerOffer' }, 0);
    expect(flow.state.phase).toBe('peer-offered');
    expect(rematchLine(flow.state)).toBe(REMATCH_TEXT.peerOffered);
    flow.feed({ kind: 'again' }, 10);
    expect(flow.state.phase).toBe('pairing');
    expect(log).toEqual(['offer']);
  });

  it('unanswered offer times out into a normal re-queue and withdraws', () => {
    const { flow, log } = setup();
    flow.feed({ kind: 'again' }, 0);
    flow.feed({ kind: 'tick' }, REMATCH_OFFER_TIMEOUT_MS - 1);
    expect(flow.state.phase).toBe('offered');
    flow.feed({ kind: 'tick' }, REMATCH_OFFER_TIMEOUT_MS);
    expect(flow.state).toMatchObject({ phase: 'requeue', reason: 'timeout' });
    expect(log).toEqual(['offer', 'withdraw']);
  });

  it('pairing that never starts falls back to the queue', () => {
    const { flow } = setup();
    flow.feed({ kind: 'again' }, 0);
    flow.feed({ kind: 'paired' }, 100);
    flow.feed({ kind: 'tick' }, 100 + REMATCH_PAIR_TIMEOUT_MS);
    expect(flow.state).toMatchObject({ phase: 'requeue', reason: 'pair-timeout' });
  });

  it('opponent leaving re-queues with its own line', () => {
    const { flow } = setup();
    flow.feed({ kind: 'again' }, 0);
    flow.feed({ kind: 'peerLeft' }, 5);
    expect(flow.state).toMatchObject({ phase: 'requeue', reason: 'peer-left' });
    expect(rematchLine(flow.state)).toBe(REMATCH_TEXT.peerLeft);
  });

  it('a failed send re-queues; repeated Again sends once; terminal phases ignore input', () => {
    const bad = setup(false);
    bad.flow.feed({ kind: 'again' }, 0);
    expect(bad.flow.state).toMatchObject({ phase: 'requeue', reason: 'send-failed' });
    const ok = setup();
    ok.flow.feed({ kind: 'again' }, 0);
    ok.flow.feed({ kind: 'again' }, 1);
    expect(ok.log).toEqual(['offer']);
    ok.flow.feed({ kind: 'peerLeft' }, 2);
    ok.flow.feed({ kind: 'matchStart' }, 3);
    expect(ok.flow.state.phase).toBe('requeue');
  });

  it('leaving while offered withdraws; no banned words in any line', () => {
    const { flow, log } = setup();
    flow.feed({ kind: 'again' }, 0);
    flow.feed({ kind: 'leave' }, 1);
    expect(log).toEqual(['offer', 'withdraw']);
    expect(REMATCH_TEXT.again).toBe('Play again');
    for (const t of Object.values(REMATCH_TEXT)) expect(t).not.toMatch(/classic|arcade|ruleset|capture|room|friend/i);
  });
});
