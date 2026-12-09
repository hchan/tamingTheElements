import type manifest from './manifest.generated.json';

/** Sound id union derived from the generated legacy asset manifest. */
export type SoundId = (typeof manifest.sounds)[number]['id'];
