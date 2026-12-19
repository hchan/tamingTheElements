import { describe, expect, it } from 'vitest';
import { SetupHandshake, type ControlPipe } from './control';
import { encodeHello, type Hello } from './handshake';

const H: Hello = { simVersion: 1, flags: 0, cheats: false, seed: 5, chapter: 1, difficulty: 1, p1: [{ character: 'a', xp: 1 }], p2: [{ character: 'b', xp: 2 }] };
const mk = (inbox: Uint8Array[]): { pipe: ControlPipe; sent: Uint8Array[] } => {
  const sent: Uint8Array[] = [];
  return { sent, pipe: { send: (m) => void sent.push(m), receive: () => inbox.shift() } };
};
const hello = (h: Hello): Uint8Array => Uint8Array.from([1, ...encodeHello(h)]);

describe('control audit 1218ai', () => {
  it('sends HELLO once, READY once, and goes only after both', () => {
    const inbox: Uint8Array[] = [];
    const { pipe, sent } = mk(inbox);
    const s = new SetupHandshake(pipe, H);
    expect(s.poll()).toBe('waiting-hello');
    expect(sent.length).toBe(1);
    expect([...sent[0] ?? []]).toEqual([...hello(H)]);
    inbox.push(hello(H));
    expect(s.poll()).toBe('waiting-ready');
    expect([...sent[1] ?? []]).toEqual([2]);
    expect(s.poll()).toBe('waiting-ready');
    expect(sent.length).toBe(2);
    inbox.push(hello(H));
    expect(s.poll()).toBe('waiting-ready');
    expect(sent.length).toBe(2);
    inbox.push(Uint8Array.of(2));
    expect(s.poll()).toBe('go');
    inbox.push(Uint8Array.of(3, 0));
    expect(s.poll()).toBe('go');
    expect(s.reason).toBeUndefined();
  });

  it('rejects with mismatch index byte per reason and keeps it decided', () => {
    const order = ['simVersion', 'flags', 'cheats', 'seed', 'chapter', 'difficulty', 'roster'];
    const diffs: Partial<Hello>[] = [{ simVersion: 2 }, { flags: 1 }, { cheats: true }, { seed: 6 }, { chapter: 2 }, { difficulty: 2 }, { p2: [] }];
    diffs.forEach((d, i) => {
      const inbox = [hello({ ...H, ...d }), Uint8Array.of(2)];
      const { pipe, sent } = mk(inbox);
      const s = new SetupHandshake(pipe, H);
      expect(s.poll()).toBe('rejected');
      expect(s.reason).toBe(order[i]);
      expect([...sent[sent.length - 1] ?? []]).toEqual([3, i]);
      expect(sent.length).toBe(2);
      inbox.push(hello(H));
      expect(s.poll()).toBe('rejected');
      expect(sent.length).toBe(2);
    });
  });

  it('malformed input rejects with 255; peer REJECT is not echoed', () => {
    const cases: Uint8Array[][] = [[Uint8Array.of(2)], [Uint8Array.of(9)], [Uint8Array.of(1, 0, 0)]];
    for (const inbox of cases) {
      const { pipe, sent } = mk(inbox);
      const s = new SetupHandshake(pipe, H);
      expect(s.poll()).toBe('rejected');
      expect(s.reason).toBe('malformed');
      expect([...sent[sent.length - 1] ?? []]).toEqual([3, 255]);
    }
    const { pipe, sent } = mk([Uint8Array.of(3, 1)]);
    const s = new SetupHandshake(pipe, H);
    expect(s.poll()).toBe('rejected');
    expect(s.reason).toBe('peer-rejected');
    expect(sent.length).toBe(1);
  });
});
