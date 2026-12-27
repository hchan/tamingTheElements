---
status: done
added: 2026-12-27
priority: high
class: test
---
# Two browser tests broken by the new help texts pass again

The full browser run on `ada9a57` failed twice after help-texts-match-new-moves-1227:

- Key screen: binding G shows the Assist note, a second status message, so the test's "the status" matched two elements.
- Help at 1280x720 was 2105 px tall against a limit of 2100, because the Dash and Super lessons had grown.

## Files

- `src/ui/screens/help-guide.ts`
- `tests/e2e/a11y-features.spec.ts`

## Outcome

The key test reads only the rebind message, not the Assist note (covered in `src/ui/screens/key-bindings.dom.test.ts`) or the
gamepad section's empty status. Measured in the browser: the Super lesson alone wrapped to a third line; shorter, the page is
2076 px (was 2105), and the 2100 px limit is unchanged. Tests: `tests/e2e/a11y-features.spec.ts` and
`tests/e2e/help-controls.spec.ts` (both long gate, no tag: already existing tests).
