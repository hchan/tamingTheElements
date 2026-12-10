---
status: done
added: 2026-12-01
---

# Online chat setting off/emotes hint

## Problem

Choosing Chat Off or Emotes only gives no text explaining the change, so chat may look broken.

## Proposed fix

A role=status hint under the select, linked by aria-describedby, one text per mode, updated on change.

## Test

Dom test: set the select to off, the describedby target text is non-empty and mentions off.
