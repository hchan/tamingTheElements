---
status: idea
added: 2026-12-27
priority: medium
class: bug
---
# Online: a move that was taken back leaves nothing on screen

Online shows the local guess first. When the other player's late input changes the past, a move, hit or super already shown may never have happened.
Known gap: a super taken back that way can leave its drawn area up for its normal length. Other effects have not been checked.

- Goal: go through every event-driven effect, banner, HUD call and looping sound, and find which stay after their event is taken back, or show twice.
- Fix those a player would notice (about a quarter of a second or longer, or anything that misstates the fight). Leave short sparks alone, with the reason.
- Test: a local test that shows an event, takes it back, and finds nothing left; it fails without the fix.
- Acceptance: a table of effect, result and evidence in the Outcome. Mac only, no sim rule change.
