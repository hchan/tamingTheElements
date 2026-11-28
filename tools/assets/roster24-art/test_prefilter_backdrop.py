"""Tests for prefilter.py backdrop mode (synthetic images, no GPU).

Run: ~/claudetmp/venv/bin/python -I -m unittest discover -s tools/assets/roster24-art -p 'test_prefilter_backdrop.py'
"""
import subprocess, sys, tempfile, unittest
from pathlib import Path
from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
W, H = 1280, 720


def good():
    """Vertical gradient, brighter at the edges, calm dark centre."""
    im = Image.new("RGB", (W, H))
    d = ImageDraw.Draw(im)
    for x in range(W):
        v = 40 + int(160 * abs(x - W / 2) / (W / 2))
        d.line([(x, 0), (x, H)], fill=(v, v // 2, 20 + v // 4))
    return im


class T(unittest.TestCase):
    def run_pf(self, name, im):
        d = Path(tempfile.mkdtemp()); im.save(d / name)
        r = subprocess.run([sys.executable, "-I", str(HERE / "prefilter.py"), "backdrop", str(d)],
                           capture_output=True, text=True)
        return r.stdout

    def test_good_passes(self):
        self.assertIn("PASS a.png", self.run_pf("a.png", good()))

    def test_blank_flat_small_aspect_alpha_text_fail(self):
        self.assertIn("FAIL a.png  blank", self.run_pf("a.png", Image.new("RGB", (W, H), (0, 0, 0))))
        self.assertIn("near-uniform", self.run_pf("a.png", Image.new("RGB", (W, H), (120, 90, 60))))
        self.assertIn("too small", self.run_pf("a.png", good().resize((640, 360))))
        self.assertIn("bad aspect", self.run_pf("a.png", good().resize((1000, 1000)).resize((1280, 1280))))
        self.assertIn("transparent", self.run_pf("a.png", Image.new("RGBA", (W, H), (200, 100, 50, 0))))
        im = good(); d = ImageDraw.Draw(im)
        for i in range(60):
            d.rectangle([100 + i * 16, 640, 106 + i * 16, 690], fill=(255, 255, 255))
        self.assertIn("text/watermark", self.run_pf("a.png", im))

    def test_busy_centre_fails(self):
        im = good(); d = ImageDraw.Draw(im)
        for i in range(0, 400, 8):
            d.rectangle([400 + i, 200, 404 + i, 520], fill=(250, 250, 250) if i % 16 == 0 else (0, 0, 0))
        self.assertIn("busy centre", self.run_pf("a.png", im))


if __name__ == "__main__":
    unittest.main()
