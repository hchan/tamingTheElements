import { describe, expect, it } from 'vitest';
import { readDeployedSim } from './online-stale-build';

const answer = (body: string, status = 200) => (): Promise<Response> => Promise.resolve(new Response(body, { status }));

describe('the sim version the site serves', () => {
  it('is asked for under the site path, past the browser cache', async () => {
    const asked: Array<[string, RequestInit]> = [];
    const sim = await readDeployedSim((url, init) => { asked.push([url, init]); return answer('{"sim":7}')(); }, '/tamingTheElements/');
    expect(asked).toEqual([['/tamingTheElements/sim-version.json', { cache: 'no-store' }]]);
    expect(sim).toBe(7);
  });

  it.each([
    ['a missing file', answer('{"sim":999}', 404)],
    ['a web page instead', answer('<!doctype html>')],
    ['no number', answer('{"sim":"999"}')],
    ['null', answer('null')],
    ['no network', (): Promise<Response> => Promise.reject(new TypeError('offline'))],
  ])('is unknown with %s', async (_name, fetcher) => {
    await expect(readDeployedSim(fetcher, '/')).resolves.toBeUndefined();
  });
});
