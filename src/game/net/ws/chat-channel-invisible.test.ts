import { describe, expect, it } from 'vitest';
import { ChatChannel } from './chat-channel';

/** Characters that draw nothing but are not in the relay's blank list: a line of only these would show as an empty one. */
const INVISIBLE = ['ㅤ', '⠀', '‎', '͏', '⁣', '️', 'ᅟ ㅤ', '\u{e0041}'];

const channel = (): { c: ChatChannel; sent: string[] } => {
  const sent: string[] = [];
  return { sent, c: new ChatChannel({ sendChat: (t) => sent.push(t) }, () => 0) };
};

describe('a chat line that draws nothing', () => {
  it('adds no line when it comes from the opponent', () => {
    const { c } = channel();
    INVISIBLE.forEach((text, seq) => { expect(c.receive({ seq, text }), JSON.stringify(text)).toBe(false); });
    expect(c.lines()).toEqual([]);
  });

  it('is not sent', () => {
    const { c, sent } = channel();
    for (const text of INVISIBLE) expect(c.send(text), JSON.stringify(text)).toEqual({ kind: 'empty' });
    expect(sent).toEqual([]);
  });

  it('leaves a line with something to see alone', () => {
    const { c, sent } = channel();
    expect(c.receive({ seq: 0, text: '❤️' })).toBe(true);
    expect(c.send('ggㅤ').kind).toBe('sent');
    expect(sent).toEqual(['ggㅤ']);
  });
});
