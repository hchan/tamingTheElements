---
status: idea
added: 2026-12-27
priority: high
---

# New fight moves checked in Online play and replays

Orbs, the partner assist, the guard feint and the cast cancel went live in the last week of December 2026. In Online play they have mostly been checked by reading the code. A desync, a lost button press or a doubled effect after a rollback would spoil a real match.

## Acceptance

- Two simulated players over the in-process link, with delay, jitter and loss, use every new move on purpose; their state hashes agree all match long.
- Each new input reaches the other side, or the Online screens and help do not offer it.
- Events from the new moves show and sound once after a rollback, not twice and not zero times.
- A recorded match with the new moves replays to the same final hash.
- Every fault is fixed with a test that fails without the fix, or closed here with a written reason.
