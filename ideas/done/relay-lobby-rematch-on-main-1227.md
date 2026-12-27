---
status: done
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

## Outcome

The release branch behind `relay-v1.3.0` is merged; the server code equals that release. Package version is 1.3.0, both features stay off unless the operator turns them on. Two pinned lists in `src/core/relay/constants-audit-1218ab.test.ts` and the version pin in `tests/repo/docs-claims-batch-13-1218.test.ts` were updated. No new tag.
