// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { dailyResultRow } from './daily-result-row';

afterEach(() => {
  document.body.replaceChildren();
});

const flush = async () => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};

describe('dailyResultRow', () => {
  it('renders the line in a row with the expected id and a typed button', () => {
    const row = dailyResultRow('Daily 12 won', () => Promise.resolve());
    document.body.append(row);
    expect(row.id).toBe('dailyResultRow');
    expect(row.textContent).toContain('Daily 12 won');
    const button = row.querySelector('button');
    expect(button?.type).toBe('button');
    expect(button?.textContent).toBe('Copy result');
    expect(row.querySelector('[role="status"]')).not.toBeNull();
  });

  it('copies the line and shows Copied', async () => {
    const copy = vi.fn(() => Promise.resolve());
    const row = dailyResultRow('line', copy);
    row.querySelector('button')?.click();
    await flush();
    expect(copy).toHaveBeenCalledWith('line');
    expect(row.querySelector('[role="status"]')?.textContent).toBe('Copied');
  });

  it('shows Copy failed when copy rejects', async () => {
    const row = dailyResultRow('line', () => Promise.reject(new Error('no')));
    row.querySelector('button')?.click();
    await flush();
    expect(row.querySelector('[role="status"]')?.textContent).toBe('Copy failed');
  });
});
