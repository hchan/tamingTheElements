import { describe, expect, it } from 'vitest';
import { dedupeRaw, removeRow, rewriteQueue, type QueueIo } from '../../tools/ci/mq-runner-pure';

/** In-memory queue file; `onWriteTmp` lets a test land an append mid-rewrite, like mq-add.sh's `>>`. */
function fakeFs(initial: string, onWriteTmp?: (fs: { text: string }, n: number) => void) {
  const fs = { text: initial, tmp: '', writes: 0 };
  const io: QueueIo = {
    read: () => fs.text,
    size: () => Buffer.byteLength(fs.text),
    writeTmp: (t) => {
      fs.tmp = t;
      fs.writes++;
      onWriteTmp?.(fs, fs.writes);
    },
    commit: () => {
      fs.text = fs.tmp;
    },
  };
  return { fs, io };
}

describe('mq-runner queue rewrite vs concurrent append', () => {
  it('keeps a row appended after the runner snapshot when deduping', () => {
    const { fs, io } = fakeFs('a\tone\na\tdup\nb\ttwo\n');
    fs.text += 'c\tnew\n'; // appended between snapshot and rewrite
    expect(rewriteQueue(io, dedupeRaw)).toBe(true);
    expect(fs.text).toBe('a\tone\nb\ttwo\nc\tnew\n');
  });

  it('retries when an append lands between the re-read and the rename', () => {
    const { fs, io } = fakeFs('a\tone\na\tdup\n', (f, n) => {
      if (n === 1) f.text += 'c\tnew\n';
    });
    expect(rewriteQueue(io, dedupeRaw)).toBe(true);
    expect(fs.writes).toBe(2);
    expect(fs.text).toBe('a\tone\nc\tnew\n');
  });

  it('leaves the queue untouched when every attempt loses the race', () => {
    const { fs, io } = fakeFs('a\tone\nb\ttwo\n', (f) => {
      f.text += 'x\tracer\n';
    });
    expect(rewriteQueue(io, (c) => removeRow(c, 'a\tone'), 3)).toBe(false);
    expect(fs.text.startsWith('a\tone\nb\ttwo\n')).toBe(true);
    expect(fs.text).toContain('x\tracer\n');
  });

  it('writes nothing when there is no change', () => {
    const { fs, io } = fakeFs('a\tone\n');
    expect(rewriteQueue(io, dedupeRaw)).toBe(false);
    expect(fs.writes).toBe(0);
  });
});
