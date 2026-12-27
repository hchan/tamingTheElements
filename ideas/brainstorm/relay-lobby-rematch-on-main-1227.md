---
status: idea
added: 2026-12-27
priority: high
---

# Relay server code for the open-games list and rematch is on main

## Problem

The relay's lobby (open games list) and rematch code was only ever released from side branches (tags `relay-v1.2.0` and `relay-v1.3.0`). Main's relay package was still 1.1.0, although main's client already speaks those frames and `docs/RELAY-PACKAGE.md` says a release is a commit on main. The next relay release from main would have dropped both features.

## Files

`src/core/relay/`, `packages/relay/package.json`, `docs/ONLINE-PROTOCOL.md`, `docs/RELAY-PACKAGE.md`.

## Test

`src/core/relay/lobby.test.ts`, `src/core/relay/rematch.test.ts` and the relay conformance cases.

## Acceptance

The relay tests pass on main with both features present and off by default; the client and relay frame layouts agree.
