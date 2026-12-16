---
name: play-local
description: Run the game locally in a browser (dev server or production preview), with the useful URL flags for Classic, Arcade, tester mode and demos. Use when asked to run, play or try the game locally.
argument-hint: [dev|preview] [port]
allowed-tools: Bash(corepack pnpm dev *), Bash(corepack pnpm dev), Bash(corepack pnpm build), Bash(corepack pnpm preview *), Bash(kill *), Bash(lsof *), Bash(open *), Read
---

# play-local

Runs Taming the Elements on your machine. Use `corepack pnpm` (`pnpm` may not be on PATH).

## Procedure

Run the script (it checks the port, starts the server detached, waits until it answers, opens the browser, prints one line):

`tools/dev/play-local.sh [dev|preview] [port] [query]` e.g. `tools/dev/play-local.sh dev 5173 '?ff=arenaDemo&seed=7'`

Mode default `dev`, port default `5173`; it refuses the reserved e2e ports. Preview builds first (URL flags do NOT work there). If the port is already serving, it just opens the browser. Report the printed URL and pid. When finished, `kill <pid>` (never `pkill -f vite`).

## URL flags (dev/test builds only)

| URL | What you get |
| --- | --- |
| `/` | Normal menu, Classic game (Skip is canvas-drawn at about (1150,46); the starting hero is random) |
| `/?ff=play` | Loads Phaser and stops on the Preload bar (by design: no arena starts; `createGame(..., false)` stays on Preload). Use `?ff=arenaDemo` for a fight |
| `/?ff=arenaDemo` | Arena demo |
| `/?ff=arenaDemo,arcade` | Arena demo with the Arcade ruleset (bot demo; dev and test builds) |
| `/?hero=curomo&foe=rokcore` | Starts a demo fight with the chosen heroes (any character slug; each flag alone swaps one side; implies `arenaDemo`; add `&manual=1` and drive it with `__TTE__.arena.step`) |
| `/?manual=1` | Manual stepping for debugging |
| `/?seed=123` | Fixed seed for repeatable runs |

Combine with `&`, e.g. `/?ff=arenaDemo&seed=7`. Tester mode (full garrison and abilities) is in the in-game settings; see docs/TESTER-MODE.md. The Arcade ruleset is on for everyone (arcade-setting.ts, docs/FUN-DESIGN.md 2.19); `?ff=arenaDemo,arcade` forces it in the demo.

## Controls and display

Arrow keys move, Space attacks. Display Size is in Settings (new players start at Largest). Classic is the legacy ruleset; Arcade is the new fun-focused one.

When stepping by hand (`__TTE__.arena.step`), check `frozen` (or the `sweepDrawn` hook) before judging hit-stop: a hit freezes the sim for 4-10 ticks, so positions stay flat until it ends.

## Report

Say the mode, the URL, and whether the server came up cleanly. Do not edit code in this skill.
