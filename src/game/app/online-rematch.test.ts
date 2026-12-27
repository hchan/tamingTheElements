import { describe, expect, it } from 'vitest';
import {
  REMATCH_OFFER_TIMEOUT_MS, REMATCH_PAIR_TIMEOUT_MS, REMATCH_PEER_OFFER_LAPSE_MS, REMATCH_TEXT, RematchFlow, RematchWire, rematchLine,
  stepRematch, REMATCH_START, type RematchInput, type RematchState, type RematchTransport,
} from './online-rematch';
import { REMATCH_OFFER_MIN_GAP_MS } from '../net/ws/rematch-protocol';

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

  it('an opponent offer with no further word lapses, sending nothing; Play again just before it still accepts', () => {
    const gone = setup();
    gone.flow.feed({ kind: 'peerOffer' }, 100);
    gone.flow.feed({ kind: 'tick' }, 100 + REMATCH_PEER_OFFER_LAPSE_MS - 1);
    expect(gone.flow.state.phase).toBe('peer-offered');
    gone.flow.feed({ kind: 'tick' }, 100 + REMATCH_PEER_OFFER_LAPSE_MS);
    expect(gone.flow.state).toMatchObject({ phase: 'requeue', reason: 'timeout' });
    expect(gone.log).toEqual([]);
    const late = setup();
    late.flow.feed({ kind: 'peerOffer' }, 0);
    late.flow.feed({ kind: 'again' }, REMATCH_PEER_OFFER_LAPSE_MS - 1);
    late.flow.feed({ kind: 'tick' }, REMATCH_PEER_OFFER_LAPSE_MS);
    expect(late.flow.state.phase).toBe('pairing');
    expect(REMATCH_PEER_OFFER_LAPSE_MS).toBeGreaterThan(REMATCH_OFFER_TIMEOUT_MS);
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

describe('RematchWire (fake socket)', () => {
  function wire(caps = 4, sendOk = true) {
    const sent: number[][] = [];
    let t = 0;
    const w = new RematchWire({ send: (f) => { sent.push([...f]); return sendOk; } }, caps, () => undefined, () => t);
    return { w, sent, at: (ms: number) => { t = ms; } };
  }
  it('a withdraw inside the relay 1 s gap is delayed, not sent or dropped', () => {
    const sent: number[][] = [];
    const later: { ms: number; fn: () => void }[] = [];
    let t = 0;
    const w = new RematchWire({ send: (f) => { sent.push([...f]); return true; } }, 4, () => undefined, () => t,
      (ms, fn) => { later.push({ ms, fn }); });
    w.again();
    t = 300;
    w.leave();
    expect(sent).toEqual([[0x28, 1]]);
    expect(later.map((l) => l.ms)).toEqual([700]);
    later[0]?.fn();
    expect(sent).toEqual([[0x28, 1], [0x28, 0]]);
  });
  it('a withdraw after the gap goes out at once', () => {
    const sent: number[][] = [];
    let t = 0;
    const w = new RematchWire({ send: (f) => { sent.push([...f]); return true; } }, 4, () => undefined, () => t,
      () => { throw new Error('no delay expected'); });
    w.again();
    t = 1000;
    w.leave();
    expect(sent).toEqual([[0x28, 1], [0x28, 0]]);
  });
  it('offer then peer offer then MATCH_START', () => {
    const { w, sent, at } = wire();
    w.again();
    expect(sent).toEqual([[0x28, 1]]);
    at(500);
    expect(w.onFrame(Uint8Array.of(0x29, 0))).toBe(true);
    expect(w.flow.state.phase).toBe('pairing');
    w.onMatchStart();
    expect(w.flow.state.phase).toBe('started');
  });
  it('peer offers first, my accept sends one offer', () => {
    const { w, sent } = wire();
    w.onFrame(Uint8Array.of(0x29, 0));
    expect(w.flow.state.phase).toBe('peer-offered');
    w.again();
    expect(sent).toEqual([[0x28, 1]]);
  });
  it('peer withdrew ends as declined; peer left ends as peer-left', () => {
    const a = wire();
    a.w.again(); a.w.onFrame(Uint8Array.of(0x29, 1));
    expect(a.w.flow.state.reason).toBe('declined');
    const b = wire();
    b.w.again(); b.w.onFrame(Uint8Array.of(0x29, 2));
    expect(b.w.flow.state.reason).toBe('peer-left');
  });
  it('own timeout withdraws and re-queues', () => {
    const { w, sent, at } = wire();
    w.again();
    at(REMATCH_OFFER_TIMEOUT_MS);
    w.tick();
    expect(w.flow.state.reason).toBe('timeout');
    expect(sent).toEqual([[0x28, 1], [0x28, 0]]);
  });
  it('ERROR 0x000F ends the offer without a send; other codes are not handled', () => {
    const { w, sent } = wire();
    w.again();
    expect(w.onError(9)).toBe(false);
    expect(w.flow.state.phase).toBe('offered');
    expect(w.onError(0x000f)).toBe(true);
    expect(w.flow.state.phase).toBe('requeue');
    expect(sent).toEqual([[0x28, 1]]);
  });
  it('caps clear: nothing is ever sent and the flow re-queues', () => {
    const { w, sent } = wire(3);
    expect(w.available).toBe(false);
    w.again();
    expect(sent).toEqual([]);
    expect(w.flow.state.reason).toBe('send-failed');
  });
  it('a dead link ends as send-failed; unrelated frames are ignored', () => {
    const { w } = wire(4, false);
    expect(w.onFrame(Uint8Array.of(0x70, 0))).toBe(false);
    w.again();
    expect(w.flow.state.reason).toBe('send-failed');
  });
});

describe('stepRematch (pure reducer)', () => {
  const inputs: RematchInput[] = [
    { kind: 'again' }, { kind: 'peerOffer' }, { kind: 'peerLeft' }, { kind: 'peerDeclined' },
    { kind: 'paired' }, { kind: 'matchStart' }, { kind: 'tick' }, { kind: 'leave' },
  ];
  const at = (phase: RematchState['phase'], extra: Partial<RematchState> = {}): RematchState => ({ ...REMATCH_START, phase, ...extra });

  it.each(['started', 'requeue'] as const)('%s state is unchanged by every input', (phase) => {
    const s = at(phase);
    for (const input of inputs) {
      const r = stepRematch(s, input, 99_999);
      expect(r.state).toBe(s);
      expect(r.send).toBeNull();
    }
  });

  it('any input sequence emits at most 1 offer and 1 withdraw (relay: 1 per second)', () => {
    let worst = 0;
    const walk = (s: RematchState, depth: number, offers: number, withdraws: number, nowMs: number): void => {
      expect(offers).toBeLessThanOrEqual(1);
      expect(withdraws).toBeLessThanOrEqual(1);
      worst = Math.max(worst, offers + withdraws);
      if (depth === 0) return;
      for (const input of inputs) {
        const r = stepRematch(s, input, nowMs);
        walk(r.state, depth - 1, offers + (r.send === 'offer' ? 1 : 0), withdraws + (r.send === 'withdraw' ? 1 : 0), nowMs + REMATCH_OFFER_TIMEOUT_MS);
      }
    };
    walk(REMATCH_START, 6, 0, 0, 0);
    expect(worst).toBe(2);
  });

  it('KNOWN GAP: leave within the relay gap of again sends a withdraw the relay may refuse (ERROR 9)', () => {
    const first = stepRematch(REMATCH_START, { kind: 'again' }, 0);
    const r = stepRematch(first.state, { kind: 'leave' }, REMATCH_OFFER_MIN_GAP_MS - 1);
    expect(first.send).toBe('offer');
    expect(r.send).toBe('withdraw');
  });

  it('a second again changes nothing', () => {
    const first = stepRematch(REMATCH_START, { kind: 'again' }, 100);
    expect(first.send).toBe('offer');
    const second = stepRematch(first.state, { kind: 'again' }, 200);
    expect(second.state).toBe(first.state);
    expect(second.send).toBeNull();
  });

  it('again after the peer offered goes to pairing and sends an offer', () => {
    const s = at('peer-offered', { peerOffered: true });
    const r = stepRematch(s, { kind: 'again' }, 1000);
    expect(r.state).toMatchObject({ phase: 'pairing', iOffered: true, peerOffered: true, deadlineMs: 1000 + REMATCH_PAIR_TIMEOUT_MS });
    expect(r.send).toBe('offer');
  });

  it.each(['idle', 'offered', 'peer-offered', 'pairing'] as const)('peerLeft from %s requeues with reason peer-left', (phase) => {
    const r = stepRematch(at(phase), { kind: 'peerLeft' }, 0);
    expect(r.state).toMatchObject({ phase: 'requeue', reason: 'peer-left', iOffered: false, peerOffered: false });
    expect(r.send).toBeNull();
  });
});
