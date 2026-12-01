---
status: done
added: 2026-12-01
---

# Pad capture switch resets previous button

## Problem

startCapture called stop() without re-rendering, so clicking a second action left the first button on "Press a button..." with keyCapturing and no listener.

## Fix

startCapture now calls finish(null) when a capture is active (re-render) and re-queries the clicked button by id. Done.

## Test

pad-bindings-section.dom.test.ts "switching capture to a second action restores the first button".
