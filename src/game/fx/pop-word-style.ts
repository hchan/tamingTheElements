import { GORE_POP, HIDE_POP } from './brazgor-fx';
import { SPRAY_POP } from './kindrel-fx';
import { BREATH_POP, COIL_POP } from './ouroth-fx';
import { SKITTER_POP } from './zephra-fx';
import { MEND_POP } from './umbrel-fx';
import { LURE_POP } from './glimmaw-fx';
import { BELL_POP, PULL_POP } from './hyalia-zephra-abyssor-fx';

/** Look of an arena pop word (pure; the view turns it into a Phaser text). SNAG and unlisted words are pale parchment with a thick dark outline. */
export interface PopWordStyle { label: string; color: string; stroke: string; strokeThickness: number }

export function popWordStyle(word: string): PopWordStyle {
  const heal = word === 'HEAL';
  const color = heal ? '#8fb892'
    : word === SPRAY_POP || word === GORE_POP || word === HIDE_POP || word === COIL_POP || word === BREATH_POP ? '#f0b070'
    : word === SKITTER_POP ? '#c4cdc8'
    : word === MEND_POP ? '#c8c48a'
    : word === LURE_POP || word === PULL_POP ? '#9fd8cf'
    : word === BELL_POP ? '#c4cdc8'
    : '#f4e6c0';
  return { label: heal ? `+ ${word}` : word, color, stroke: '#0a0806', strokeThickness: heal ? 3 : 6 };
}
