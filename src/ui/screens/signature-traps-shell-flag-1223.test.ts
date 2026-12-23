import { describe, expect, it } from 'vitest';
import { SHELL_OWNER, STONE_SHELL_ENABLED } from '@core/menu-index';
import { REAL_SIGNATURE_FLAGS, enabledSignatureHeroes } from './signature-traps';

describe('signature traps shell flag', () => {
  it('the real flag object reads STONE_SHELL_ENABLED, so Help lists rokcore exactly when it is on', () => {
    expect(REAL_SIGNATURE_FLAGS.shell).toBe(STONE_SHELL_ENABLED);
    expect(enabledSignatureHeroes().includes(SHELL_OWNER)).toBe(STONE_SHELL_ENABLED);
  });
});
