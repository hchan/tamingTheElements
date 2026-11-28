import { describe, expect, it } from 'vitest';
import { defaultRemote, newId } from '../../tools/ci/e2e-route-remote';
import { hitLine, type Hit } from '../../tools/ci/gate-cache';

describe('defaultRemote', () => {
  it('falls back to Ubuntu and plain ssh', () => {
    expect(defaultRemote('pc', {})).toEqual({ alias: 'pc', distro: 'Ubuntu', ssh: 'ssh' });
  });
  it('takes distro and ssh from the env, ignoring empty values', () => {
    expect(defaultRemote('pc', { TTE_REMOTE_DISTRO: 'Debian', TTE_SSH: '/bin/myssh' })).toEqual({ alias: 'pc', distro: 'Debian', ssh: '/bin/myssh' });
    expect(defaultRemote('pc', { TTE_REMOTE_DISTRO: '', TTE_SSH: '' })).toMatchObject({ distro: 'Ubuntu', ssh: 'ssh' });
  });
});

describe('newId', () => {
  it('formats timestamp, lane and a 6-hex suffix', () => {
    const id = newId('short', new Date('2026-11-27T01:02:03.456Z'));
    expect(id).toMatch(/^20261127-010203-short-[0-9a-f]{6}$/);
  });
  it('differs between calls at the same instant', () => {
    const now = new Date('2026-11-27T01:02:03Z');
    const ids = new Set(Array.from({ length: 8 }, () => newId('short', now)));
    expect(ids.size).toBeGreaterThan(1);
  });
});

describe('hitLine', () => {
  it('renders label, short hashes, kind, age and the --force hint', () => {
    const h: Hit = { kind: 'commit', treeShort: 'abc1234', baseShort: 'def5678', ageMin: 7 };
    expect(hitLine('gate:fast', h)).toBe('gate:fast: cache hit tree abc1234 base def5678 (commit, 7 min old; --force reruns)');
  });
});
