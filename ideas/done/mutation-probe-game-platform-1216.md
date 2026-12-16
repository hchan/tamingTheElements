---
status: done
added: 2026-12-16
priority: low
sim: no
---

# Mutation probe of src/game/platform (2026-12-16)

Method: change one condition, branch or constant in the production file, run only that module's test file, expect red, `git checkout` the
mutation away. A green mutation was either closed with the smallest new test case (red with the mutation, green without; confirmed by rerunning the
same mutation) or judged equivalent. Not touched: local-flag.ts, record-setting.ts, tutorial-setting.ts (another builder's branch), src/core.
Modules probed (10): volume-setting, game-speed-setting, damage-numbers-setting, survival-best, hero-lesson-done, daily-challenge-record,
guest-token-store, a11y/prefs, a11y/touch-layout, input/bindings, input/keys-moved-note (plus text, idle-look, cleanse-info: all red or data-only).
About 130 mutations; the first-run greens are below.

| Module | Mutation (first run green) | Result | Test added |
| --- | --- | --- | --- |
| survival-best | stored value `1.5` accepted (drop `Number.isInteger(v)`) | gap | stored fraction/negative/string reads 0 |
| survival-best | `wins <= best` to `<` (equal value rewritten) | gap | equal value does not call setItem |
| survival-best | `v > 0` to `v >= 0`; drop `wins < 0` | equivalent (0 either way; `<= read` covers negatives) | none |
| hero-lesson-done | filter keeps non-strings | gap | mark after `[1,"a",null]` stores only strings |
| hero-lesson-done | drop `Array.isArray` | equivalent (filter on an object throws, caught) | none |
| daily-challenge-record | drop `day < 1` (`2026-01-00` valid) | gap | `isDailyDate('2026-01-00')` false |
| daily-challenge-record | drop `Number.isFinite(timeSec)` (stored `1e999`) | gap | stored Infinity ignored |
| daily-challenge-record | `timeSec <` to `<=` (equal time rewritten) | gap | equal result not rewritten |
| daily-challenge-record | drop `month < 1`, `month > 12`, `Array.isArray(v)` | equivalent (MONTH_DAYS lookup gives 0; array keys never valid dates) | none |
| guest-token-store | `MAX_GUEST_TOKEN_MS` 24 h to 12 h | gap | pins 86_400_000 |
| guest-token-store | drop `raw === null` early return (empty storage calls removeItem) | gap | empty load never calls removeItem |
| guest-token-store | drop `typeof until === 'number'`; drop `storage === undefined` in clearGuestToken | equivalent (string compare is false; undefined.removeItem throws, caught) | none |
| a11y/prefs | `savedPrefs(undefined)` crashes (drop `=== undefined`) | gap | `savedPrefs(undefined)` is `{}` |
| a11y/prefs | drop `delete rest.highContrast` | gap | stale highContrast dropped when equal to OS |
| a11y/prefs | media query strings changed (test matched by substring) | gap | exact query strings asserted |
| a11y/touch-layout | `any-pointer: coarse` query changed | gap | exact query asserted |
| a11y/touch-layout | side check drops `'right'`; `?? false` to `?? true` | equivalent (default 'right'; undefined arg takes the default matchMedia) | none |
| input/bindings | `slot < next.length` to `<=` (primary key bound to alternate slot) | gap | one-key action, same key, slot 1 |
| input/bindings | `keys.length < SLOTS_PER_ACTION` to `<=`, constant 3 | gap | 3 stored keys keep 2 |
| input/bindings | drop `keys.includes(c)` (repeat in one list) | gap | `[KeyD, KeyD]` gives `[KeyD]` |
| input/bindings | drop length check in `sameBindings` (prefix of default is "default", so the custom layout is not saved) | gap, real | prefix list is not default and is saved |
| input/bindings | `Minus` label changed; `CODE_SHAPE` 24 to 25 chars | gap | label `-`; 24 ok, 25 rejected |
| input/bindings | drop `held !== slot`; drop `a !== action`; drop `fallback.length === 0`; drop `Array.isArray(raw)` | equivalent (self-swap; guarded by next check; empty assign; array parses to defaults) | none |
| input/keys-moved-note | `=== '1'` to `!== null` | gap | flag value `0` is not "played before" |
| input/keys-moved-note | unbound action pushes `[k]` (join gives ", ,") | gap | no empty entry in the text |
| input/keys-moved-note | `slot3` named Tag swapped to `slot4` | gap | exact `Tag 9, Tag 2 0` |

All other mutations in volume-setting, game-speed-setting, damage-numbers-setting, text, idle-look (lookup, fallbacks), cleanse-info and the rest
of the modules above went red at once. Not probed for lack of a pure target: idle-look amounts (data constants only).
Note: one `git checkout` hit a transient index.lock mid-run; the affected two results (prefs contrast and reduced-motion queries) were rerun clean.
