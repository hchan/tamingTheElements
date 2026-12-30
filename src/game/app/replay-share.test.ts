import { describe, expect, it } from 'vitest';
import { decodeShareText, encodeShareLink, encodeShareText, MAX_LINK_LENGTH, readShareLink, replayTextRefusal, SHARE_PREFIX } from './replay-share';

describe('replay share text', () => {
  it('round-trips JSON, including non-ASCII', () => {
    const json = JSON.stringify({ header: { seed: 1, name: 'Fiára ✓' }, hashes: [1, 2, 3] });
    const text = encodeShareText(json);
    expect(text.startsWith(SHARE_PREFIX)).toBe(true);
    expect(text).not.toContain('\n');
    expect(decodeShareText(`  ${text}\n`)).toEqual({ ok: true, json });
  });

  it('accepts a raw replay JSON body', () => {
    expect(decodeShareText(' {"a":1} ')).toEqual({ ok: true, json: '{"a":1}' });
  });

  it('rejects empty, foreign and damaged text', () => {
    expect(decodeShareText('  ').ok).toBe(false);
    expect(decodeShareText('hello').ok).toBe(false);
    expect(decodeShareText(`${SHARE_PREFIX}@@@`)).toEqual({ ok: false, message: 'Replay text is damaged.' });
    expect(decodeShareText(`${SHARE_PREFIX}/w==`).ok).toBe(false);
  });

  it('calls share text that was cut short damaged', () => {
    const text = encodeShareText(JSON.stringify({ header: { seed: 1 }, hashes: [1, 2, 3] }));
    expect(decodeShareText(text.slice(0, SHARE_PREFIX.length + 20))).toEqual({ ok: false, message: 'Replay text is damaged.' });
  });
});

describe('replay share link', () => {
  const json = JSON.stringify({ header: { seed: 1, name: 'Fiára ✓' }, hashes: [1, 2, 3] });

  it('round-trips through the fragment and drops an existing hash', () => {
    const link = encodeShareLink('https://x.test/game/#main', json);
    expect(link?.startsWith('https://x.test/game/#replay?t=')).toBe(true);
    expect(readShareLink(link?.slice(link.indexOf('#')) ?? '')).toEqual({ ok: true, json });
  });

  it('ignores fragments without a share parameter', () => {
    expect(readShareLink('#main')).toBeUndefined();
    expect(readShareLink('#replay?x=1')).toBeUndefined();
  });

  it('rejects a damaged link', () => {
    expect(readShareLink('#replay?t=TTE-REPLAY1%3A%40%40%40')).toEqual({ ok: false, message: 'Replay text is damaged.' });
    expect(readShareLink('#replay?t=')).toEqual({ ok: false, message: 'Paste replay text first.' });
  });

  it('reads a link whose + was left unescaped by a chat app', () => {
    const json = '{"a":">>>"}';
    const text = encodeShareText(json);
    expect(text).toContain('+');
    expect(readShareLink(`#replay?t=${text}`)).toEqual({ ok: true, json });
  });

  it('returns undefined over the length cap so the caller falls back to copy text', () => {
    expect(encodeShareLink('https://x.test/', 'x'.repeat(MAX_LINK_LENGTH))).toBeUndefined();
  });

  it('decodeShareText accepts a pasted share link, with surrounding whitespace', () => {
    const link = encodeShareLink('https://x.test/tte/', json) ?? '';
    expect(decodeShareText(link)).toEqual({ ok: true, json });
    expect(decodeShareText('  ' + link + '\n')).toEqual({ ok: true, json });
  });

  it('decodeShareText accepts a link wrapped in other text', () => {
    const link = encodeShareLink('https://x.test/tte/', json) ?? '';
    expect(decodeShareText('look ' + link + ' gg')).toEqual({ ok: true, json });
    expect(decodeShareText(link + '\nnice game')).toEqual({ ok: true, json });
    expect(decodeShareText('look ' + link + ' gg')).toEqual(decodeShareText(link));
  });

  it('decodeShareText still rejects other links and junk', () => {
    expect(decodeShareText('https://x.test/#main').ok).toBe(false);
    expect(decodeShareText('junk')).toEqual({ ok: false, message: 'Not replay text.' });
  });
});

describe('replay text as people paste it', () => {
  const json = JSON.stringify({ header: { seed: 1, name: 'Fiára ✓' }, hashes: [1, 2, 3] });
  const text = encodeShareText(json);
  const link = encodeShareLink('https://x.test/tte/', json) ?? '';
  // Narrower than any mail client, and wide enough to keep the prefix on the first line.
  const wrap = (s: string): string => s.replace(/.{48}/g, '$&\n');

  it.each([
    ['in backticks', `\`${text}\``],
    ['in a code block', `\`\`\`\n${text}\n\`\`\``],
    ['in quotes', `"${text}"`],
    ['after a few words', `my replay: ${text}`],
    ['with words after it', `${text} good game`],
    ['wrapped over lines with words after it', `${wrap(text)}\nnice game`],
    ['as a link in angle brackets', `<${link}>`],
    ['as a link ending a sentence', `Look at ${link}.`],
    ['as a link in brackets', `(${link})`],
    ['as a link wrapped over lines', wrap(link)],
  ])('loads a code %s', (_name, pasted) => {
    expect(decodeShareText(pasted)).toEqual({ ok: true, json });
  });

  it('loads an opened link with a full stop on its end', () => {
    expect(readShareLink(`${link.slice(link.indexOf('#'))}.`)).toEqual({ ok: true, json });
  });

  it('still calls a code with its end missing damaged', () => {
    expect(decodeShareText(`\`${text.slice(0, -8)}\` good game`)).toEqual({ ok: false, message: 'Replay text is damaged.' });
  });
});

describe('a file that is not a replay', () => {
  it('says so for a save export and points to Settings', () => {
    const save = JSON.stringify({ format: 'tte-save', schemaVersion: 2, savedAt: 1, data: {} });
    expect(replayTextRefusal('The replay has no header.', save, 1)).toBe('This is a save file, not a replay. Use Import save in Settings.');
  });

  it('says so for any other JSON', () => {
    expect(replayTextRefusal('The replay has no header.', '{"name":"x"}', 1)).toBe('This is not a replay file.');
    expect(replayTextRefusal('This is not a replay file.', '[1]', 1)).toBe('This is not a replay file.');
  });

  it('calls a file with a header damaged, without the parser detail', () => {
    expect(replayTextRefusal('The replay has an invalid seed.', '{"header":{}}', 1)).toBe('This replay is damaged, so it cannot be played.');
    expect(replayTextRefusal('The file is not valid JSON.', '{"a', 1)).toBe('This is not a replay file, or it is damaged.');
  });
});
