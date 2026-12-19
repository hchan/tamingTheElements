import doc from '../../../../docs/ONLINE-PROTOCOL.md?raw';
import { describe, expect, it } from 'vitest';
import * as E from './relay-errors';

/** Rows of the section 5 table: `0x000N` | name, as { code, name }. */
function docRows(): { code: number; name: string }[] {
  const text = doc;
  const start = text.indexOf('## 5. Error codes');
  const end = text.indexOf('\n## 6.', start);
  expect(start).toBeGreaterThanOrEqual(0);
  const section = text.slice(start, end);
  return [...section.matchAll(/^\| `0x([0-9A-Fa-f]{4})` \| ([a-z-]+) \|/gm)].map((m) => ({ code: parseInt(m[1] ?? '', 16), name: m[2] ?? '' }));
}

const toExport = (name: string): string => `ERR_${name.toUpperCase().replace(/-/g, '_')}`;

describe('relay error codes (docs/ONLINE-PROTOCOL.md section 5)', () => {
  it('has one ERR_* export per doc row and one row per export, with equal values', () => {
    const rows = docRows();
    expect(rows.length).toBeGreaterThan(0);
    const fromDoc = Object.fromEntries(rows.map((r) => [toExport(r.name), r.code]));
    expect(rows.length).toBe(Object.keys(fromDoc).length);
    expect({ ...E }).toEqual(fromDoc);
  });
});
