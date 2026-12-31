import { describe, expect, it } from 'vitest';
import { REPO_URL, aboutModel } from './about';

describe('aboutModel', () => {
  const m = aboutModel({ VITE_APP_VERSION: '1.2.3', VITE_APP_COMMIT: 'abc1234' });
  it('links to the GitHub repository and exposes no email address', () => {
    expect(m.contactUrl).toBe(REPO_URL);
    expect(JSON.stringify(m)).not.toMatch(/@|mailto/i);
  });
  it('includes author, credits and the version stamp', () => {
    expect(m.author).toBe('Henry Chan');
    expect(m.credits).toEqual([
      'Game design and code: Henry Chan',
      'Built with Phaser, TypeScript and Vite',
      'Some ability icons adapted from "Painterly Spell Icons" by J. W. Bjerk, CC BY 3.0',
      'Talon Rake icon glyph "Triple scratches" by Lorc, game-icons.net, CC BY 3.0',
      'Bristle Stomp icon glyph "Deer Track" by Delapouite, game-icons.net, CC BY 3.0',
    ]);
    expect(m.version).toBe('v1.2.3 (abc1234)');
  });
});
