// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { ARCADE_RACES } from './arcade-pick';
import { touchButtons } from './touch-controls';
import { arcadePickView } from '../../ui/screens/arcade-versus';
import { sel } from '../../ui/screens/arcade-versus-kit';

// Moved from tests/e2e/arcade.spec.ts ("the picker offers all 24 heroes" and "the Arcade touch buttons ... (2v2 and 3v3)": 10 and 11 buttons).
afterEach(() => {
  document.body.replaceChildren();
});

describe('Versus picker roster and touch buttons', () => {
  it('the default roster has 24 heroes, umbrel among them, and both race pulldowns list them plus Empty (25 options)', () => {
    expect(ARCADE_RACES).toHaveLength(24);
    expect(ARCADE_RACES).toContain('umbrel');
    document.body.append(
      arcadePickView({
        races: ARCADE_RACES,
        levels: [{ value: 'normal', label: 'Normal' }],
        current: { player: 'sindarosa', enemy: 'pax', level: 'normal', size: '1', mode: 'ai', partner: 'pax', partner2: 'lavax', enemyPartner: 'pax', enemyPartner2: 'lavax' },
        onStart: () => undefined,
      }),
    );
    for (const id of ['arcadePlayer', 'arcadeEnemy']) {
      const options = [...sel(id).options];
      expect(options, id).toHaveLength(25);
      expect(options.map((o) => o.value)).toContain('umbrel');
    }
  });

  it('a 2v2 team gets 10 touch buttons with Tag, a 3v3 team 11 with Tag 2 (the spec counted them on the page)', () => {
    const two = touchButtons(2);
    expect(two).toHaveLength(10);
    expect(two.map((b) => b.id)).toContain('arcadeTag');
    const three = touchButtons(3);
    expect(three).toHaveLength(11);
    expect(three.map((b) => b.id)).toContain('arcadeTag2');
  });
});
