---
status: done
added: 2026-12-13
priority: medium
---

# Key and gamepad capture on the Key Bindings screen are exclusive

Starting a key or pad capture, or pressing either reset or preset, now ends the other capture and restores its button label.
The pad section takes an `onCaptureStart` callback and exposes `cancel()`. Tests in `src/ui/screens/key-bindings.dom.test.ts`.
