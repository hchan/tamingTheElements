---
status: done
added: 2026-12-24
priority: medium
sim: no
size: S
class: bug
---

# online-screens-truth-check-1224

Every sentence and control a player sees on the Online screens before and after a match (lobby, quick match, hero pick,
chat, ping line, ladder, rematch, failure messages) must be true of what the game does. The in-match guest view is covered
by online-guest-view-check-1224.

Acceptance: each wrong claim is fixed with a unit or dom test seen failing first; screenshots from the local or mocked
online harness.

## Outcome

Eight wrong claims fixed, each test seen failing first. New cases are in `src/game/app/online-quick-truth.dom.test.ts`
unless another file is named.

- Chat "Emotes only" still showed the opponent's typed text. Test `src/game/app/online-chat.dom.test.ts`.
- Chat "Report" answered "Reported" although the report stays on the device. Same test file.
- A refused lobby name sent the player to Settings; the field is "Your name" on this screen.
  Test `src/game/app/online-lobby-view.dom.test.ts`.
- With storage refusing writes, a hosted game carried another random name than the "Your name" field.
- "Show open games" was offered while the game is resting.
- "Your opponent switched tabs" stayed up after they came back.
- The hero selects could show one hero twice while the match used another.
- A player who had not pressed Play again was put back into the search when the opponent left the result screen.

Left open (unclear, not changed): the hero element on an open-games row is the host's preselected hero, not yet a pick;
the ping words measure the trip to the online service, not to the opponent; the "Link: poor" grade also counts ticks
stalled while the opponent's tab was hidden, for the rest of the match (counted in `src/core/net/session.ts`); a queue
wait of 0xFFFF (unknown in the protocol) would be printed as a time if a relay ever sent it.

Pictures (mocked relay, PC, 1280x720) confirmed the hero selects, emotes-only, the report note, the switched-tabs line
going away, the result screen after the opponent left and the resting screen.

