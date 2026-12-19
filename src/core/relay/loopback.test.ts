import { describe, expect, it } from 'vitest';
import { encodeFrame, type Frame } from './codec';
import { LoopbackSender } from './loopback';
import { encodeText } from './text-codec';

const pong = (nonce: number): Frame => ({ t: 'pong', nonce });
const text = (f: Frame): string => encodeText(encodeFrame(f));

describe('LoopbackSender', () => {
  it('delivers immediately to the listener of that connection only and records every send', () => {
    const s = new LoopbackSender();
    const a: string[] = [];
    const b: string[] = [];
    s.listen('a', (t) => a.push(t));
    s.listen('b', (t) => b.push(t));
    s.send('a', 'x');
    s.send('c', 'nobody');
    expect(a).toEqual(['x']);
    expect(b).toEqual([]);
    expect(s.sent).toEqual([
      { conn: 'a', data: 'x' },
      { conn: 'c', data: 'nobody' },
    ]);
  });

  it('hold() queues frames and release() delivers them in the given order, then delivers live again', () => {
    const s = new LoopbackSender();
    const got: string[] = [];
    s.listen('a', (t) => got.push(t));
    s.hold();
    s.send('a', '1');
    s.send('a', '2');
    s.send('a', '3');
    expect(got).toEqual([]);
    s.release((f) => [...f].reverse());
    expect(got).toEqual(['3', '2', '1']);
    s.send('a', '4');
    expect(got).toEqual(['3', '2', '1', '4']);
  });

  it('release can duplicate frames and a second hold() keeps the existing queue', () => {
    const s = new LoopbackSender();
    const got: string[] = [];
    s.listen('a', (t) => got.push(t));
    s.hold();
    s.send('a', '1');
    s.hold();
    s.send('a', '2');
    s.release((f) => [...f, ...f.slice(0, 1)]);
    expect(got).toEqual(['1', '2', '1']);
  });

  it('records closes separately from sends and clear() empties both', () => {
    const s = new LoopbackSender();
    s.send('a', 'x');
    s.close('a', 4005);
    expect(s.closed).toEqual([{ conn: 'a', code: 4005 }]);
    expect(s.sent).toHaveLength(1);
    s.clear();
    expect(s.sent).toHaveLength(0);
    expect(s.closed).toHaveLength(0);
  });

  it('framesFor decodes only frames for that connection and skips undecodable ones', () => {
    const s = new LoopbackSender();
    s.send('a', text(pong(7)));
    s.send('b', text(pong(8)));
    s.send('a', '!!not base64 or a frame!!');
    s.send('a', text(pong(9)));
    expect(s.framesFor('a')).toEqual([pong(7), pong(9)]);
    expect(s.framesFor('b')).toEqual([pong(8)]);
    expect(s.framesFor('zzz')).toEqual([]);
  });
});
