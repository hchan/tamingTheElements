import { beforeEach, describe, expect, it } from 'vitest';
import { FakeLobbyRelay, LOBBY_ERRORS, LOBBY_LIMITS, type FakeLobbyConn } from '../support/fake-lobby-relay';

const SIM = 7;
const FLAGS = 3;
const req = (over: Record<string, unknown> = {}) => ({ name: 'Ann', element: 1, flags: FLAGS, simVersion: SIM, ...over });

let t = 0;
let relay: FakeLobbyRelay;
const conn = (latency = 0): FakeLobbyConn => relay.connect(latency);
const hostCode = (c: FakeLobbyConn, over: Record<string, unknown> = {}): string => {
  const r = c.host(req(over));
  if (!r.ok) throw new Error(r.error);
  return r.code;
};
const rows = (c: FakeLobbyConn, sim = SIM, flags = FLAGS) => {
  const r = c.list(sim, flags);
  if (!r.ok) throw new Error(r.error);
  return r.rows;
};

beforeEach(() => {
  t = 1000;
  relay = new FakeLobbyRelay(() => t);
});

describe('fake lobby relay', () => {
  it('hosts, lists and joins; a successful join removes the row and notifies the host', () => {
    const h = conn(120);
    const code = hostCode(h);
    const g = conn();
    expect(rows(g)).toEqual([{ code, name: 'Ann', element: 1, pingHint: 2 }]);
    expect(g.join(code, SIM)).toEqual({ ok: true });
    expect(h.events).toEqual([{ type: 'peer-joined' }]);
    t += LOBBY_LIMITS.listIntervalMs;
    expect(rows(conn())).toEqual([]);
  });

  it('keeps private rooms out of the list but joinable by code', () => {
    const code = hostCode(conn(), { public: false });
    expect(rows(conn())).toEqual([]);
    expect(conn().join(code, SIM).ok).toBe(true);
  });

  it('validates names: control chars stripped, empty and over 16 bytes rejected', () => {
    const c = conn();
    expect(c.host(req({ name: '\u0001\u0007' }))).toMatchObject({ ok: false, error: 'badRequest' });
    expect(c.host(req({ name: 'x'.repeat(17) }))).toMatchObject({ ok: false });
    expect(c.host(req({ name: 'é'.repeat(9) }))).toMatchObject({ ok: false }); // 18 bytes
    hostCode(c, { name: 'A\u0000B' });
    expect(rows(conn())[0]?.name).toBe('AB');
  });

  it('caps the list at 20 rows and buckets pingHint 0..4', () => {
    for (let i = 0; i < 25; i++) hostCode(conn(i === 0 ? 9999 : 0));
    const list = rows(conn());
    expect(list).toHaveLength(LOBBY_LIMITS.listMax);
    expect(list[0]?.pingHint).toBe(4);
  });

  it('shows a mismatching requester an empty list, and rejects a direct join with sim-mismatch', () => {
    const code = hostCode(conn());
    expect(rows(conn(), SIM + 1)).toEqual([]);
    expect(rows(conn(), SIM, FLAGS + 1)).toEqual([]);
    expect(conn().join(code, SIM + 1)).toEqual({ ok: false, error: 'simMismatch', id: LOBBY_ERRORS.simMismatch });
  });

  it('answers room-full and no-room with the design ids', () => {
    const code = hostCode(conn());
    expect(conn().join(code, SIM).ok).toBe(true);
    expect(conn().join(code, SIM)).toEqual({ ok: false, error: 'roomFull', id: 0x000f });
    expect(conn().join('ZZZZ', SIM)).toEqual({ ok: false, error: 'noRoom', id: 0x0006 });
  });

  it('allows one open room per connection (busy)', () => {
    const c = conn();
    const code = hostCode(c);
    expect(c.host(req())).toMatchObject({ error: 'busy', id: 0x0005 });
    expect(c.join(code, SIM)).toMatchObject({ error: 'busy' });
    const other = hostCode(conn());
    const g = conn();
    g.join(other, SIM);
    expect(g.host(req())).toMatchObject({ error: 'busy' });
    g.leave();
    expect(g.host(req()).ok).toBe(true);
  });

  it('rate-limits LOBBY_LIST to one per 2 s per connection and keeps working after', () => {
    const c = conn();
    expect(c.list(SIM, FLAGS).ok).toBe(true);
    expect(c.list(SIM, FLAGS)).toMatchObject({ ok: false, error: 'rateLimited', id: 0x0009 });
    t += LOBBY_LIMITS.listIntervalMs;
    expect(c.list(SIM, FLAGS).ok).toBe(true);
  });

  it('hides a room after 90 s without a host frame; a host frame refreshes it', () => {
    const h = conn();
    const code = hostCode(h);
    t += 60_000;
    h.send(new Uint8Array([1]));
    t += 60_000;
    expect(rows(conn())).toHaveLength(1);
    t += 31_000;
    expect(rows(conn())).toEqual([]);
    expect(conn().join(code, SIM)).toMatchObject({ error: 'noRoom' });
  });

  it('expires a room after the 10 minute TTL even with traffic, and tells both sides', () => {
    const h = conn();
    const code = hostCode(h);
    const g = conn();
    g.join(code, SIM);
    for (let i = 0; i < 11; i++) { t += 60_000; h.send(new Uint8Array([i])); }
    expect(relay.roomCount()).toBe(0);
    expect(h.events.at(-1)).toEqual({ type: 'room-expired' });
    expect(g.events.at(-1)).toEqual({ type: 'room-expired' });
    expect(conn().join(code, SIM)).toMatchObject({ error: 'noRoom' });
  });

  it('closes the room when the host leaves and tells the guest', () => {
    const h = conn();
    const code = hostCode(h);
    const g = conn();
    g.join(code, SIM);
    h.leave();
    expect(g.events.at(-1)).toEqual({ type: 'peer-left' });
    expect(relay.roomCount()).toBe(0);
    expect(g.room).toBeNull();
  });

  it('relays frames both ways and tells the host when the guest leaves', () => {
    const h = conn();
    const g = conn();
    g.join(hostCode(h), SIM);
    h.send(new Uint8Array([1]));
    g.send(new Uint8Array([2]));
    expect(g.events).toEqual([{ type: 'frame', data: new Uint8Array([1]) }]);
    expect(h.events.at(-1)).toEqual({ type: 'frame', data: new Uint8Array([2]) });
    g.leave();
    expect(h.events.at(-1)).toEqual({ type: 'peer-left' });
  });

  describe('room chat', () => {
    it('is relayed between host and guest only, with length limits', () => {
      const h = conn();
      const g = conn();
      const bystander = conn();
      g.join(hostCode(h), SIM);
      expect(h.chat('hi')).toEqual({ ok: true });
      expect(g.events.at(-1)).toEqual({ type: 'chat', from: 'host', line: 'hi' });
      expect(bystander.events).toEqual([]);
      expect(h.chat('')).toMatchObject({ error: 'badRequest' });
      expect(h.chat('x'.repeat(121))).toMatchObject({ error: 'badRequest' });
      expect(bystander.chat('hey')).toMatchObject({ error: 'noRoom' });
    });

    it('needs a guest, allows a burst of 3 then 1 line per second', () => {
      const h = conn();
      const code = hostCode(h);
      expect(h.chat('alone')).toMatchObject({ error: 'noRoom' });
      conn().join(code, SIM);
      expect([h.chat('1').ok, h.chat('2').ok, h.chat('3').ok]).toEqual([true, true, true]);
      expect(h.chat('4')).toMatchObject({ error: 'rateLimited' });
      t += 1000;
      expect(h.chat('5').ok).toBe(true);
      expect(h.chat('6').ok).toBe(false);
    });
  });
});
