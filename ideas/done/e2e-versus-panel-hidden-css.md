---
status: done
added: 2026-12-01
sim: no
size: S
---

# Versus panel `[hidden]` is only checked as an attribute

## Problem

Pyramid s6b replaced `versus-panel-collapse.spec.ts` with a dom test that checks the `hidden` attribute, not computed CSS. A stylesheet rule that overrides `[hidden]` (for example `display:flex` on the panel) would go unnoticed and the panel would stay visible.

## Proposed fix

Add a CSS-rule test asserting that no rule sets `display` on the panel's `[hidden]` state, or pin a global `[hidden]{display:none!important}` rule.

## Test

The new test fails when a `display` rule is added for the panel's `[hidden]` state and passes on main.
