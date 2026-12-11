import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseFailureDetail } from '../../tools/ci/pc-gate-logic';

const id = (s: string): string => s;

describe('conformance-ws failure detail in the gate log', () => {
  it('the assertion message puts the failing case ids on the AssertionError line parseFailureDetail keeps', () => {
    const log = [' FAIL  src/testing/net/ws-int/conformance-ws.int.test.ts > relay:conformance runner > passes the whole suite',
      'AssertionError: failing cases: malformed.binary, hello.ack: expected [ \'malformed.binary\', …(1) ] to deeply equal []',
      '- Expected', '+ Received', '+   "malformed.binary",'].join('\n');
    expect(parseFailureDetail(log, id).some((l) => l.startsWith('AssertionError:') && l.includes('malformed.binary'))).toBe(true);
  });

  it('conformance-ws.int.test.ts names the failing case ids in its assertion message', () => {
    const src = readFileSync('src/testing/net/ws-int/conformance-ws.int.test.ts', 'utf8');
    expect(src).toContain('`failing cases: ${');
  });
});
