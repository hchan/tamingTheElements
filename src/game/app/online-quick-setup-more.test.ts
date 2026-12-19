import { describe, expect, it } from 'vitest';
import { characterId, helloOf, SetupHandshake, type ControlPipe } from '@core/index';
import { decodePick, encodePick, onlineSetup } from './online-pick';
import { QuickSetup, type QuickSetupResult } from './online-quick-setup';

/** Two in-memory ends of a lossless control link. */
function pipes(): { a: ControlPipe & { sent: Uint8Array[] }; b: ControlPipe & { sent: Uint8Array[] } } {
  const qa: Uint8Array[] = [];
  const qb: Uint8Array[] = [];
  const sentA: Uint8Array[] = [];
  const sentB: Uint8Array[] = [];
  return {
    a: { sent: sentA, send: (m) => void (sentA.push(m), qb.push(m)), receive: () => qa.shift() },
    b: { sent: sentB, send: (m) => void (sentB.push(m), qa.push(m)), receive: () => qb.shift() },
  };
}

const SEED = 0xfedcba98;
const LAVAX = characterId('lavax');
const PAX = characterId('pax');
const TREENOC = characterId('treenoc');

function pair(seed = SEED) {
  const p = pipes();
  return { p, qa: new QuickSetup(p.a, 0, seed), qb: new QuickSetup(p.b, 1, seed) };
}

function go(r: QuickSetupResult) {
  if (r === 'waiting' || r.t !== 'go') throw new Error('expected go, got ' + JSON.stringify(r));
  return r.setup;
}

describe('QuickSetup pick exchange', () => {
  it('ready sends exactly one pick stamped with the server seed, and later calls are ignored', () => {
    const { p, qa } = pair();
    expect(qa.picked).toBe(false);
    qa.ready({ race: LAVAX, bench: [PAX] });
    expect(qa.picked).toBe(true);
    qa.ready({ race: PAX });
    expect(p.a.sent).toHaveLength(1);
    expect(decodePick((p.a.sent[0] ?? new Uint8Array()))).toEqual({ race: LAVAX, bench: [PAX], seed: SEED });
  });

  it('a seed with the top bit set is sent unsigned', () => {
    const { p, qa } = pair(-1);
    qa.ready({ race: LAVAX });
    expect(decodePick((p.a.sent[0] ?? new Uint8Array()))?.seed).toBe(0xffffffff);
  });

  it('waits until both picks are in, and opponentPicked flips after the poll that reads it', () => {
    const { p, qa, qb } = pair();
    expect(qa.opponentPicked).toBe(false);
    expect(qa.poll()).toBe('waiting');
    qb.ready({ race: PAX });
    expect(qa.opponentPicked).toBe(false);
    expect(qa.poll()).toBe('waiting');
    expect(qa.opponentPicked).toBe(true);
    expect(qa.picked).toBe(false);
    expect(qb.opponentPicked).toBe(false);
    expect(p.a.sent).toHaveLength(0);
  });

  it('with our pick sent but none received it stays waiting', () => {
    const { qa } = pair();
    qa.ready({ race: LAVAX });
    expect(qa.poll()).toBe('waiting');
    expect(qa.opponentPicked).toBe(false);
  });

  it('reads one message for the opponent pick, so a following message is left for the handshake', () => {
    const p = pipes();
    const qa = new QuickSetup(p.a, 0, SEED);
    qa.ready({ race: LAVAX });
    p.b.send(encodePick({ race: PAX, seed: SEED }));
    p.b.send(new Uint8Array([99, 98]));
    // the extra message is read by the handshake (malformed there), not taken as a second pick
    expect(qa.poll()).toEqual({ t: 'rejected', reason: 'malformed' });
    expect(qa.opponentPicked).toBe(true);
  });

  it('a malformed opponent message is rejected as malformed and stays rejected', () => {
    const { p, qa } = pair();
    qa.ready({ race: LAVAX });
    p.b.send(new Uint8Array([1, 2, 3]));
    expect(qa.poll()).toEqual({ t: 'rejected', reason: 'malformed' });
    expect(qa.opponentPicked).toBe(false);
    p.b.send(encodePick({ race: PAX, seed: SEED }));
    expect(qa.poll()).toEqual({ t: 'rejected', reason: 'malformed' });
    expect(qa.opponentPicked).toBe(false);
  });

  it('an unknown race is malformed even before we have picked', () => {
    const { p, qa } = pair();
    p.b.send(new Uint8Array([10, 3, 120, 120, 120, 0, 0, 0, 1]));
    expect(qa.poll()).toEqual({ t: 'rejected', reason: 'malformed' });
  });
});

describe('QuickSetup setup and handshake', () => {
  it('slot 0 is team 0 and slot 1 is team 1, both with the same setup and the same seed', () => {
    const { qa, qb } = pair();
    qa.ready({ race: LAVAX, bench: [PAX, TREENOC] });
    qb.ready({ race: PAX, bench: [LAVAX, TREENOC] });
    let ra: QuickSetupResult = 'waiting';
    let rb: QuickSetupResult = 'waiting';
    for (let i = 0; i < 20 && (ra === 'waiting' || rb === 'waiting'); i++) {
      ra = qa.poll();
      rb = qb.poll();
    }
    const sa = go(ra);
    const sb = go(rb);
    expect(sa).toEqual(sb);
    expect(sa.p1[0]?.character).toBe('lavax');
    expect(sa.p2[0]?.character).toBe('pax');
    expect(sa.seed >>> 0).toBe(SEED);
    expect(sa).toEqual(onlineSetup({ race: LAVAX, bench: [PAX, TREENOC], seed: SEED }, { race: PAX, bench: [LAVAX, TREENOC], seed: SEED }));
  });

  it('a seed with the top bit set reaches both setups as the same value', () => {
    const { qa, qb } = pair(-5);
    qa.ready({ race: LAVAX });
    qb.ready({ race: PAX });
    let ra: QuickSetupResult = 'waiting';
    let rb: QuickSetupResult = 'waiting';
    for (let i = 0; i < 20 && (ra === 'waiting' || rb === 'waiting'); i++) {
      ra = qa.poll();
      rb = qb.poll();
    }
    expect(go(ra).seed >>> 0).toBe(-5 >>> 0);
    expect(go(ra).seed).toBe(go(rb).seed);
  });

  it('keeps returning go once the handshake completed', () => {
    const { qa, qb } = pair();
    qa.ready({ race: LAVAX });
    qb.ready({ race: PAX });
    let ra: QuickSetupResult = 'waiting';
    for (let i = 0; i < 20 && ra === 'waiting'; i++) {
      ra = qa.poll();
      qb.poll();
    }
    const first = go(ra);
    expect(go(qa.poll())).toBe(first);
  });

  it('is waiting, not go, until the peer HELLO arrives', () => {
    const { qa } = pair();
    const p = pipes();
    const q = new QuickSetup(p.a, 0, SEED);
    q.ready({ race: LAVAX });
    p.b.send(encodePick({ race: PAX, seed: SEED }));
    expect(q.poll()).toBe('waiting');
    expect(q.opponentPicked).toBe(true);
    expect(qa.poll()).toBe('waiting');
  });

  it('a peer with a different sim version is rejected with that reason', () => {
    const p = pipes();
    const q = new QuickSetup(p.a, 0, SEED);
    q.ready({ race: LAVAX });
    p.b.send(encodePick({ race: PAX, seed: SEED }));
    const setup = onlineSetup({ race: LAVAX, seed: SEED }, { race: PAX, seed: SEED });
    p.b.receive(); // our pick, which the peer reads before its handshake
    const hs = new SetupHandshake(p.b, helloOf({ ...setup, simVersion: setup.simVersion + 1 }));
    let last: QuickSetupResult = 'waiting';
    for (let i = 0; i < 10 && last === 'waiting'; i++) {
      hs.poll();
      last = q.poll();
    }
    expect(last).toEqual({ t: 'rejected', reason: 'simVersion' });
  });

  it('the slot decides who is host: swapping slots swaps the sides', () => {
    const p = pipes();
    const q = new QuickSetup(p.a, 1, SEED);
    q.ready({ race: LAVAX });
    p.b.send(encodePick({ race: PAX, seed: SEED }));
    q.poll();
    const expected = onlineSetup({ race: PAX, seed: SEED }, { race: LAVAX, seed: SEED });
    expect(expected.p1[0]?.character).toBe('pax');
    p.b.receive(); // our pick, which the peer reads before its handshake
    const hs = new SetupHandshake(p.b, helloOf(expected));
    let r: QuickSetupResult = 'waiting';
    for (let i = 0; i < 10 && r === 'waiting'; i++) {
      hs.poll();
      r = q.poll();
    }
    expect(go(r)).toEqual(expected);
  });
});
