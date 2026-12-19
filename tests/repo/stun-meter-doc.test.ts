import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const DOC = readFileSync(`${ROOT}docs/design/stun-meter.md`, 'utf8');
const MODEL = readFileSync(`${ROOT}src/game/app/stun-bar-model.ts`, 'utf8');

/** Field names in the "Interface to satisfy" table of the design doc. */
function docFields(doc: string): string[] {
  const section = doc.split(/^## Interface to satisfy.*$/m)[1]?.split(/^## /m)[0] ?? '';
  return [...section.matchAll(/^\|\s*`(\w+)`\s*\|/gm)].map((m) => m[1] as string);
}

/** Field names of `interface StunMeterReading` in the model. */
function codeFields(src: string): string[] {
  const body = /export interface StunMeterReading \{([^}]*)\}/.exec(src)?.[1] ?? '';
  return [...body.matchAll(/^\s*readonly (\w+)\s*:/gm)].map((m) => m[1] as string);
}

describe('stun-meter design doc matches StunMeterReading', () => {
  it('the doc lists the same fields as the code interface, in order', () => {
    const code = codeFields(MODEL);
    expect(code.length).toBeGreaterThan(0);
    expect(docFields(DOC)).toEqual(code);
  });

  it('renaming a field on either side is detected', () => {
    const code = codeFields(MODEL);
    expect(docFields(DOC.replace('| `dizzyTicks` |', '| `dizzyLeft` |'))).not.toEqual(code);
    expect(codeFields(MODEL.replace('readonly max:', 'readonly maxValue:'))).not.toEqual(docFields(DOC));
  });

  it('status line is current: no removed sim hold, no done idea called blocked', () => {
    expect(DOC).not.toMatch(/sim hold/i);
    for (const m of DOC.matchAll(/ideas\/done\/[\w-]+\.md[^.]*?\bblocked\b/gs)) {
      expect.fail(`done idea called blocked: ${m[0]}`);
    }
  });
});
