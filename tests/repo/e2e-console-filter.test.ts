import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { isCollectedConsoleMessage } from '../e2e/parity/console-filter';

describe('e2e console-error filter', () => {
  it('drops net::ERR_NETWORK_CHANGED failed-resource errors', () => {
    expect(isCollectedConsoleMessage('error', 'Failed to load resource: net::ERR_NETWORK_CHANGED')).toBe(false);
  });
  it('keeps other failed-resource errors and real console errors', () => {
    expect(isCollectedConsoleMessage('error', 'Failed to load resource: net::ERR_CONNECTION_REFUSED')).toBe(true);
    expect(isCollectedConsoleMessage('error', 'Failed to load resource: the server responded with a status of 404 (Not Found)')).toBe(true);
    expect(isCollectedConsoleMessage('error', 'TypeError: x is not defined')).toBe(true);
    expect(isCollectedConsoleMessage('log', 'hello')).toBe(false);
    expect(isCollectedConsoleMessage('warning', 'Texture has no frame')).toBe(true);
  });
  it('collectErrors uses the filter', () => {
    const src = readFileSync(new URL('../e2e/parity/helpers.ts', import.meta.url), 'utf8');
    expect(src).toContain('isCollectedConsoleMessage(m.type(), m.text())');
  });
});
