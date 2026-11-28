import { describe, expect, it } from 'vitest';
import { decodeFrame, encodeFrame, type Frame } from './codec';
import { ErrorCode, PROTOCOL_VERSION, REMATCH_CAP_BIT, REMATCH_WINDOW_MS, ResultReason } from './constants';
import { RelayCore } from './core';
import { LoopbackSender } from './loopback';
import { InMemoryStore } from './memory-store';
import type { MatchRec } from './core-types';
import type { RelayCtx } from './store';
import { encodeText } from './text-codec';

const SIM = 7;

function harness(opts: { rematch?: boolean } = {}) {
  const clock = { t: 1_000_000 };
  let x = 5;
  const randomInt = (n: number): number => {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    return (x >>> 8) % n;
  };
  const store = new InMemoryStore(() => clock.t);
  const sender = new LoopbackSender();
  const core = new RelayCore(store, sender, { rematch: opts.rematch ?? true });
  const ctx: RelayCtx = { now: () => clock.t, randomInt };
  const send = (conn: string, f: Frame): Promise<void> => core.handle(conn, encodeText(encodeFrame(f)), ctx);
  const frames = <K extends Frame['t']>(conn: string, t: K): Extract<Frame, { t: K }>[] =>
    sender.framesFor(conn).filter((f) => f.t === t) as Extract<Frame, { t: K }>[];
  const notices = (conn: string): number[] => frames(conn, 'rematchNotice').map((f) => f.event);
  /** Two players matched and the match ended by agreed RESULTs. */
  const ended = async (): Promise<{ a: string; b: string; matchId: number }> => {
    for (const c of ['a', 'b']) await send(c, { t: 'hello', ver: PROTOCOL_VERSION, simVersion: SIM, resumeSession: 0 });
    await send('a', { t: 'queueJoin', mode: 0 });
    await send('b', { t: 'queueJoin', mode: 0 });
    const ms = frames('a', 'matchStart')[0] as Extract<Frame, { t: 'matchStart' }>;
    const slotA = ms.slot;
    const conns = slotA === 0 ? ['a', 'b'] : ['b', 'a'];
    for (const c of conns)
      await send(c, { t: 'result', seq: 1, matchId: ms.matchId, winner: 0, reason: ResultReason.natural, ticks: 9, finalHash: 3 });
    return { a: conns[0] as string, b: conns[1] as string, matchId: ms.matchId };
  };
  const matchRec = async (conn: string): Promise<MatchRec> => {
    const c = (await store.get(`conn:${conn}`))?.value as unknown as { match: string };
    return (await store.get(`match:${c.match}`))?.value as unknown as MatchRec;
  };
  const errs = (conn: string): number[] => frames(conn, 'error').map((e) => e.code);
  return { clock, store, sender, core, ctx, send, frames, notices, ended, matchRec, errs };
}

describe('rematch codec', () => {
  it('round-trips both frames and refuses an offer value above 1', () => {
    expect(decodeFrame(encodeFrame({ t: 'rematchOffer', offer: 1 }), 'c2s')).toEqual({ ok: true, frame: { t: 'rematchOffer', offer: 1 } });
    expect(decodeFrame(encodeFrame({ t: 'rematchNotice', event: 2 }), 's2c')).toEqual({ ok: true, frame: { t: 'rematchNotice', event: 2 } });
    expect(encodeFrame({ t: 'rematchOffer', offer: 0 })).toEqual(Uint8Array.of(0x28, 0));
    expect(decodeFrame(Uint8Array.of(0x28, 2), 'c2s')).toMatchObject({ ok: false, code: ErrorCode.badFrame });
    expect(decodeFrame(Uint8Array.of(0x29, 0), 'c2s')).toMatchObject({ ok: false, code: ErrorCode.badFrame });
  });
});

describe('rematch', () => {
  it('advertises caps bit 2 only with the option on', async () => {
    for (const on of [true, false]) {
      const h = harness({ rematch: on });
      await h.send('a', { t: 'hello', ver: PROTOCOL_VERSION, simVersion: SIM, resumeSession: 0 });
      expect(((h.frames('a', 'welcome')[0] as { caps: number }).caps & REMATCH_CAP_BIT) !== 0).toBe(on);
    }
  });

  it('with the option off, 0x28 is a bad frame and closes with 4001', async () => {
    const h = harness({ rematch: false });
    await h.send('a', { t: 'hello', ver: PROTOCOL_VERSION, simVersion: SIM, resumeSession: 0 });
    await h.send('a', { t: 'rematchOffer', offer: 1 });
    expect(h.errs('a')).toEqual([ErrorCode.badFrame]);
    expect(h.sender.closed.find((c) => c.conn === 'a')?.code).toBe(4001);
  });

  it('an offer value other than 0 or 1 is a bad frame', async () => {
    const h = harness();
    await h.send('a', { t: 'hello', ver: PROTOCOL_VERSION, simVersion: SIM, resumeSession: 0 });
    await h.core.handle('a', encodeText(Uint8Array.of(0x28, 2)), h.ctx);
    expect(h.errs('a')).toEqual([ErrorCode.badFrame]);
  });

  it('records endedMs when the match ends and refuses an offer from a connection that never played', async () => {
    const h = harness();
    await h.send('a', { t: 'hello', ver: PROTOCOL_VERSION, simVersion: SIM, resumeSession: 0 });
    await h.send('a', { t: 'rematchOffer', offer: 1 });
    expect(h.errs('a')).toEqual([ErrorCode.noRematch]);
    expect(h.sender.closed).toEqual([]);
    const p = await h.ended();
    expect((await h.matchRec(p.a)).endedMs).toBe(h.clock.t);
  });

  it('a single offer notifies the peer once, is idempotent, and a withdraw notifies again', async () => {
    const h = harness();
    const p = await h.ended();
    await h.send(p.a, { t: 'rematchOffer', offer: 1 });
    await h.send(p.a, { t: 'rematchOffer', offer: 1 });
    expect(h.notices(p.b)).toEqual([0]);
    await h.send(p.a, { t: 'rematchOffer', offer: 0 });
    await h.send(p.a, { t: 'rematchOffer', offer: 0 });
    expect(h.notices(p.b)).toEqual([0, 1]);
    expect((await h.matchRec(p.a)).first).toBe(-1);
  });

  it('two offers start a new match: slot 0 goes to whoever offered first, with the same sim and a new seed', async () => {
    const h = harness();
    const p = await h.ended();
    await h.send(p.b, { t: 'rematchOffer', offer: 1 });
    await h.send(p.a, { t: 'rematchOffer', offer: 1 });
    const sb = h.frames(p.b, 'matchStart').slice(-1)[0] as Extract<Frame, { t: 'matchStart' }>;
    const sa = h.frames(p.a, 'matchStart').slice(-1)[0] as Extract<Frame, { t: 'matchStart' }>;
    expect([sb.slot, sa.slot]).toEqual([0, 1]);
    expect(sa.matchId).toBe(sb.matchId);
    expect(sa.matchId).not.toBe(p.matchId);
    expect(sa.simVersion).toBe(SIM);
    expect(h.errs(p.a)).toEqual([]);
    expect(h.errs(p.b)).toEqual([]);
  });

  it('both offering at once starts exactly one match', async () => {
    const h = harness();
    const p = await h.ended();
    await Promise.all([h.send(p.a, { t: 'rematchOffer', offer: 1 }), h.send(p.b, { t: 'rematchOffer', offer: 1 })]);
    for (const c of [p.a, p.b]) expect(h.frames(c, 'matchStart').length).toBe(2);
    expect(h.errs(p.a).concat(h.errs(p.b))).toEqual([]);
  });

  it('a withdraw leaves first on the remaining offer', async () => {
    const h = harness();
    const p = await h.ended();
    await h.send(p.a, { t: 'rematchOffer', offer: 1 });
    await h.send(p.b, { t: 'rematchOffer', offer: 0 });
    expect(h.notices(p.a)).toEqual([]);
    const m = await h.matchRec(p.a);
    expect(m.first).toBe(m.conns.indexOf(p.a));
  });

  it('an offer after the window is no-rematch, an offer inside it works', async () => {
    const h = harness();
    const p = await h.ended();
    h.clock.t += REMATCH_WINDOW_MS - 1;
    await h.send(p.a, { t: 'rematchOffer', offer: 1 });
    expect(h.notices(p.b)).toEqual([0]);
    h.clock.t += 1;
    await h.send(p.b, { t: 'rematchOffer', offer: 1 });
    expect(h.errs(p.b)).toEqual([ErrorCode.noRematch]);
    expect(h.frames(p.b, 'matchStart').length).toBe(1);
  });

  it('a live match gives no-rematch', async () => {
    const h = harness();
    for (const c of ['a', 'b']) await h.send(c, { t: 'hello', ver: PROTOCOL_VERSION, simVersion: SIM, resumeSession: 0 });
    await h.send('a', { t: 'queueJoin', mode: 0 });
    await h.send('b', { t: 'queueJoin', mode: 0 });
    await h.send('a', { t: 'rematchOffer', offer: 1 });
    expect(h.errs('a')).toEqual([ErrorCode.noRematch]);
  });

  it('a hash mismatch and a desync set endedMs', async () => {
    const h = harness();
    const p = await h.ended();
    expect((await h.matchRec(p.a)).endedMs).toBeGreaterThan(0);
    const g = harness();
    for (const c of ['a', 'b']) await g.send(c, { t: 'hello', ver: PROTOCOL_VERSION, simVersion: SIM, resumeSession: 0 });
    await g.send('a', { t: 'queueJoin', mode: 0 });
    await g.send('b', { t: 'queueJoin', mode: 0 });
    const ms = g.frames('a', 'matchStart')[0] as Extract<Frame, { t: 'matchStart' }>;
    await g.send('a', { t: 'hash', seq: 1, matchId: ms.matchId, tick: 4, hash: 1 });
    await g.send('b', { t: 'hash', seq: 1, matchId: ms.matchId, tick: 4, hash: 2 });
    const m1 = await g.matchRec('a');
    expect([m1.live, m1.endedMs]).toEqual([false, g.clock.t]);
    const d = harness();
    for (const c of ['a', 'b']) await d.send(c, { t: 'hello', ver: PROTOCOL_VERSION, simVersion: SIM, resumeSession: 0 });
    await d.send('a', { t: 'queueJoin', mode: 0 });
    await d.send('b', { t: 'queueJoin', mode: 0 });
    const md = d.frames('a', 'matchStart')[0] as Extract<Frame, { t: 'matchStart' }>;
    await d.send('a', { t: 'desync', seq: 1, matchId: md.matchId, tick: 4, localHash: 1, remoteHash: 2 });
    expect((await d.matchRec('a')).endedMs).toBe(d.clock.t);
    await d.send('b', { t: 'rematchOffer', offer: 1 });
    expect(d.notices('a')).toEqual([0]);
  });

  it('a close of one side sends the other notice 2 and ends the pair', async () => {
    const h = harness();
    const p = await h.ended();
    await h.send(p.a, { t: 'rematchOffer', offer: 1 });
    await h.core.handleClose(p.a, h.ctx);
    expect(h.notices(p.b)).toEqual([0, 2]);
    await h.send(p.b, { t: 'rematchOffer', offer: 1 });
    expect(h.errs(p.b)).toEqual([ErrorCode.noRematch]);
    expect(h.frames(p.b, 'matchStart').length).toBe(1);
  });

  it('QUEUE_JOIN and ROOM_CREATE break the pair with notice 2; LOBBY_LIST does not', async () => {
    for (const leave of [{ t: 'queueJoin', mode: 0 }, { t: 'roomCreate' }] as const) {
      const h = harness();
      const p = await h.ended();
      await h.send(p.a, leave);
      expect(h.notices(p.b)).toEqual([2]);
      await h.send(p.b, { t: 'rematchOffer', offer: 1 });
      expect(h.errs(p.b)).toEqual([ErrorCode.noRematch]);
    }
    const h = harness();
    const p = await h.ended();
    await h.send(p.a, { t: 'lobbyList', filter: 0, flags: 0 });
    expect(h.notices(p.b)).toEqual([]);
    await h.send(p.a, { t: 'rematchOffer', offer: 1 });
    expect(h.notices(p.b)).toEqual([0]);
  });

  it('a rematch that claims the peer first makes its queue frame busy', async () => {
    const h = harness();
    const p = await h.ended();
    await h.send(p.a, { t: 'rematchOffer', offer: 1 });
    await h.send(p.b, { t: 'rematchOffer', offer: 1 });
    await h.send(p.b, { t: 'queueJoin', mode: 0 });
    expect(h.errs(p.b)).toEqual([ErrorCode.busy]);
  });

  it('offer racing a queue frame: either the rematch wins or the pair breaks, never both', async () => {
    const h = harness();
    const p = await h.ended();
    await h.send(p.a, { t: 'rematchOffer', offer: 1 });
    await Promise.all([h.send(p.b, { t: 'rematchOffer', offer: 1 }), h.send(p.b, { t: 'queueJoin', mode: 0 })]);
    const started = h.frames(p.b, 'matchStart').length === 2;
    const queued = h.frames(p.b, 'queueState').length > 0;
    expect(started !== queued).toBe(true);
  });
  it('a withdraw racing the completing offer: no stale notice, slot 0 goes to the first offerer', async () => {
    const h = harness();
    const p = await h.ended();
    await h.send(p.a, { t: 'rematchOffer', offer: 1 });
    await Promise.all([h.send(p.b, { t: 'rematchOffer', offer: 1 }), h.send(p.a, { t: 'rematchOffer', offer: 0 })]);
    const startedB = h.frames(p.b, 'matchStart');
    if (startedB.length === 2) {
      expect(startedB[1]?.slot).toBe(1);
      expect(h.notices(p.b)).toEqual([0]);
    } else {
      expect(h.notices(p.b)).toEqual([0, 1]);
      expect(h.frames(p.a, 'matchStart')).toHaveLength(1);
    }
  });
});
