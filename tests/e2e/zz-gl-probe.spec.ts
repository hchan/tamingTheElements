import { test } from '@playwright/test';

// Throwaway (ideas/brainstorm/e2e-gpu-gl-ab-1222.md): prints the WebGL renderer string. Removed before the final commit.
test('gl renderer probe', async ({ page }) => {
  await page.goto('about:blank');
  const r = await page.evaluate(() => {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') ?? c.getContext('webgl');
    if (!gl) return 'NO-WEBGL';
    const e = gl.getExtension('WEBGL_debug_renderer_info');
    return e ? `${gl.getParameter(e.UNMASKED_VENDOR_WEBGL)} | ${gl.getParameter(e.UNMASKED_RENDERER_WEBGL)}` : 'no-debug-info';
  });
  console.log(`GL_RENDERER: ${r}`);
});
