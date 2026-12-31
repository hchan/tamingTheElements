import { describe, expect, it } from 'vitest';
import config from '../../vite.config';

describe('third-party licence notices ship with the build', () => {
  it('vite.config.ts writes the bundled dependencies\' licences to a visible file', () => {
    expect(config.build?.license).toEqual({ fileName: 'third-party-licenses.md' });
  });
});
