---
status: done
added: 2026-12-15
priority: low
---

# Daily and Survival Versus back-navigation dom tests

Escape on the daily and Survival result screens returns to the menu, and unmount drops that key listener; a late result after unmount starts no round and saves nothing. Added to `daily-versus.dom.test.ts` and `survival-versus.dom.test.ts`.

Finding: during a battle (daily or Survival round) there is no Escape handler in `arcade-versus.ts` (`show()` drops the picker's keys and `startBattle` does not re-listen), so Escape does nothing mid-battle. The tests pin that today.
