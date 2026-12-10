import { describe, expect, it } from 'vitest';
import { EXIT_PORT_BUSY, EXIT_SLOT_TIMEOUT } from '../../tools/ci/browser-slot';
import { EXIT_CPU_SLOT_CANCELLED, EXIT_CPU_SLOT_TIMEOUT } from '../../tools/ci/cpu-slot';

describe('slot exit code constants', () => {
  it('browser and cpu slot timeouts share exit 75', () => {
    expect(EXIT_SLOT_TIMEOUT).toBe(75);
    expect(EXIT_CPU_SLOT_TIMEOUT).toBe(75);
    expect(EXIT_SLOT_TIMEOUT).toBe(EXIT_CPU_SLOT_TIMEOUT);
  });

  it('port busy is exit 2', () => {
    expect(EXIT_PORT_BUSY).toBe(2);
  });

  it('cpu slot cancelled is 76 and distinct from the timeout', () => {
    expect(EXIT_CPU_SLOT_CANCELLED).toBe(76);
    expect(EXIT_CPU_SLOT_CANCELLED).not.toBe(EXIT_CPU_SLOT_TIMEOUT);
  });
});
