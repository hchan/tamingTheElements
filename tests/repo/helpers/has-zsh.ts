import { spawnSync } from 'node:child_process';

/** ai-measure.sh is a zsh script (`#!/bin/zsh`, `$=M`); the Linux PC image has no zsh, so its tests skip there. */
export const hasZsh = spawnSync('zsh', ['-c', 'exit 0']).status === 0;
