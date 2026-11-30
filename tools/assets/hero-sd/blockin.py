"""Deterministic block-in for the hero art redo (HA1): brief JSON -> init / lineart / depth / mask / parts / points.

Usage: python -I tools/assets/hero-sd/blockin.py <hero> [--out DIR] [--variant V] [--brief FILE]
Reads  tools/assets/hero-sd/briefs/<hero>.json
Writes <out>/<hero>/blockin[-V]/{init.png, lineart.png, depth.png, mask.png, parts/<part>.png, points.json}
Default out: imgWorkArea/hero-sd (gitignored scratch; only masters and gen.json are ever committed).
Briefs with "version" >= 3 use the v3 renderer (render_v3, below): kinds poly (Chaikin "smooth"), taper, ellipse, ring; occlusion-aware
lineart, pillow depth, shaded + noise-textured init with glows clipped to the silhouette; "variants": {V: {remove, layers, lines}} override
layers by name and --variant V writes <out>/<hero>/blockin-V/ (no --variant = base, blockin/). v3 also writes cut-transform.json (an
estimate: cut.py writes the real one from the painting), portrait-mask-400.png, sil64.png and the 64 px IoU against public/assets/img/map/*Large.png.
Older briefs (no version) keep the legacy path below unchanged.
numpy + Pillow only; no randomness, so the same brief always gives the same bytes.

Layer kinds (all coordinates in canvas px, default canvas 1024x1024; layers draw in list order, later on top):
  polygon  {pts:[[x,y]..]}                         filled polygon
  ellipse  {c:[x,y], rx, ry, rot}                  filled ellipse, rot in degrees (positive = clockwise on screen)
  ring     {c:[x,y], rx, ry, rot, width}           hollow ellipse outline (a stroke)
  stroke   {pts:[[x,y]..], width}                  polyline with round joints
  rect     {box:[x0,y0,x1,y1]}                     filled rectangle
Every layer: name (part name), z (0..255 depth, near = light), color (#hex for init.png), optional "line": false to keep
it out of the lineart, optional "mask": false to keep it out of the silhouette (e.g. a pure light layer).
Brief extras: lines [{pts,width}] interior form lines, lights [{c,r,color,strength}] additive glows painted into init.png,
pivots {name:[x,y]}, feet_y, bg (flat key grey, default #808080).
"""
import argparse
import json
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, "../../.."))


def hex_rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def ellipse_pts(c, rx, ry, rot=0.0, n=96):
    a = math.radians(rot)
    ca, sa = math.cos(a), math.sin(a)
    out = []
    for i in range(n):
        t = 2 * math.pi * i / n
        x, y = rx * math.cos(t), ry * math.sin(t)
        out.append((c[0] + x * ca - y * sa, c[1] + x * sa + y * ca))
    return out


def stroke(d, pts, width, fill):
    pts = [tuple(p) for p in pts]
    d.line(pts, fill=fill, width=int(width), joint="curve")
    r = width / 2
    for x, y in pts:
        d.ellipse([x - r, y - r, x + r, y + r], fill=fill)


def draw_layer(d, layer, fill, outline_only=False, line_w=4):
    k = layer["kind"]
    if k == "polygon":
        pts = [tuple(p) for p in layer["pts"]]
        if outline_only:
            d.line(pts + [pts[0]], fill=fill, width=line_w, joint="curve")
        else:
            d.polygon(pts, fill=fill)
    elif k == "rect":
        b = layer["box"]
        if outline_only:
            d.rectangle(b, outline=fill, width=line_w)
        else:
            d.rectangle(b, fill=fill)
    elif k == "ellipse":
        pts = ellipse_pts(layer["c"], layer["rx"], layer["ry"], layer.get("rot", 0))
        if outline_only:
            d.line(pts + [pts[0]], fill=fill, width=line_w, joint="curve")
        else:
            d.polygon(pts, fill=fill)
    elif k in ("ring", "stroke"):
        if k == "ring":
            pts = ellipse_pts(layer["c"], layer["rx"], layer["ry"], layer.get("rot", 0))
            pts = pts + [pts[0]]
        else:
            pts = layer["pts"]
        stroke(d, pts, layer.get("width", 20), fill)
    else:
        raise SystemExit("unknown layer kind: %s" % k)


def glow(arr, c, r, color, strength):
    h, w, _ = arr.shape
    ys, xs = np.mgrid[0:h, 0:w]
    dist = np.sqrt((xs - c[0]) ** 2 + (ys - c[1]) ** 2) / float(r)
    a = np.clip(1.0 - dist, 0.0, 1.0) ** 1.6 * strength
    col = np.array(color, dtype=np.float32)
    arr[:] = arr * (1 - a[..., None]) + col * a[..., None]


def render_legacy(brief, out_dir):
    W, H = brief.get("canvas", [1024, 1024])
    bg = hex_rgb(brief.get("bg", "#808080"))
    layers = brief["layers"]
    os.makedirs(os.path.join(out_dir, "parts"), exist_ok=True)

    init = Image.new("RGB", (W, H), bg)
    di = ImageDraw.Draw(init)
    depth = Image.new("L", (W, H), 0)
    dd = ImageDraw.Draw(depth)
    line = Image.new("L", (W, H), 0)
    dl = ImageDraw.Draw(line)
    mask = Image.new("L", (W, H), 0)
    dm = ImageDraw.Draw(mask)
    parts = {}

    for layer in layers:
        di_fill = hex_rgb(layer["color"])
        draw_layer(di, layer, di_fill)
        draw_layer(dd, layer, int(layer["z"]))
        if layer.get("line", True):
            draw_layer(dl, layer, 255, outline_only=True, line_w=layer.get("lineWidth", 4))
        if layer.get("mask", True):
            draw_layer(dm, layer, 255)
            pm = parts.setdefault(layer["name"], Image.new("L", (W, H), 0))
            draw_layer(ImageDraw.Draw(pm), layer, 255)
    for ln in brief.get("lines", []):
        stroke(dl, ln["pts"], ln.get("width", 3), 255)

    arr = np.asarray(init).astype(np.float32)
    for lt in brief.get("lights", []):
        glow(arr, lt["c"], lt["r"], hex_rgb(lt["color"]), lt.get("strength", 0.9))
    Image.fromarray(np.clip(arr + 0.5, 0, 255).astype(np.uint8)).save(os.path.join(out_dir, "init.png"))
    line.save(os.path.join(out_dir, "lineart.png"))
    depth.save(os.path.join(out_dir, "depth.png"))
    mask.save(os.path.join(out_dir, "mask.png"))
    for name, pm in parts.items():
        pm.save(os.path.join(out_dir, "parts", name + ".png"))

    m = np.asarray(mask) > 0
    ys, xs = np.nonzero(m)
    points = {
        "canvas": [W, H],
        "bbox": [int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())],
        "feet_y": brief.get("feet_y"),
        "pivots": brief.get("pivots", {}),
        "lights": brief.get("lights", []),
        "bg": brief.get("bg", "#808080"),
    }
    with open(os.path.join(out_dir, "points.json"), "w") as f:
        json.dump(points, f, indent=1, sort_keys=True)
    return points


def chaikin(pts, n, closed):
    P = [(float(x), float(y)) for x, y in pts]
    for _ in range(n):
        Q = []
        m = len(P) if closed else len(P) - 1
        for i in range(m):
            a, b = P[i], P[(i + 1) % len(P)]
            Q.append((0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]))
            Q.append((0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1]))
        if not closed:
            Q = [P[0]] + Q + [P[-1]]
        P = Q
    return P


def taper_poly(pts, w0, w1, smooth):
    P = np.array(chaikin(pts, smooth, closed=False))
    seg = np.diff(P, axis=0)
    L = np.r_[0.0, np.cumsum(np.sqrt((seg ** 2).sum(1)))]
    t = L / max(L[-1], 1e-6)
    w = (w0 + (w1 - w0) * t) / 2.0
    tan = np.gradient(P, axis=0)
    tan /= np.maximum(np.linalg.norm(tan, axis=1, keepdims=True), 1e-6)
    nrm = np.stack([-tan[:, 1], tan[:, 0]], 1)
    left = P + nrm * w[:, None]
    right = P - nrm * w[:, None]
    # round cap at the base
    cap = ellipse_pts(P[0], w[0], w[0], 0, 24)
    return [tuple(p) for p in left] + [tuple(p) for p in right[::-1]], cap


def layer_mask(layer, W, H):
    m = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(m)
    k = layer["kind"]
    if k == "poly":
        d.polygon(chaikin(layer["pts"], layer.get("smooth", 3), True), fill=255)
    elif k == "taper":
        poly, cap = taper_poly(layer["pts"], layer["w0"], layer["w1"], layer.get("smooth", 3))
        d.polygon(poly, fill=255)
        if layer.get("cap", True):
            d.polygon(cap, fill=255)
    elif k == "ellipse":
        d.polygon(ellipse_pts(layer["c"], layer["rx"], layer["ry"], layer.get("rot", 0)), fill=255)
    elif k == "ring":
        d.polygon(ellipse_pts(layer["c"], layer["rx"], layer["ry"], layer.get("rot", 0)), fill=255)
        w = layer["width"]
        d.polygon(ellipse_pts(layer["c"], layer["rx"] - w, layer["ry"] - w, layer.get("rot", 0)), fill=0)
    else:
        raise SystemExit("unknown kind %s" % k)
    return np.asarray(m) > 127


def apply_variant(brief, name):
    if not name:
        return brief["layers"]
    v = brief["variants"][name]
    over = {l["name"]: l for l in v.get("layers", [])}
    out, seen = [], set()
    for l in brief["layers"]:
        if l["name"] in v.get("remove", []):
            continue
        if l["name"] in over:
            if l["name"] not in seen:
                out.extend(x for x in v["layers"] if x["name"] == l["name"])
                seen.add(l["name"])
            continue
        out.append(l)
    for l in v.get("layers", []):
        if l["name"] not in seen and l["name"] not in {x["name"] for x in brief["layers"]}:
            # new layer: insert before the first layer with a higher z
            idx = next((i for i, x in enumerate(out) if x["z"] > l["z"]), len(out))
            out.insert(idx, l)
    return out


def blur(a, r):
    im = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8))
    return np.asarray(im.filter(ImageFilter.GaussianBlur(r))).astype(np.float32) / 255.0


def render_v3(brief, out_dir, variant=None, seed=7200):
    W, H = brief.get("canvas", [1024, 1024])
    bg = np.array(hex_rgb(brief.get("bg", "#808080")), np.float32)
    layers = apply_variant(brief, variant)
    os.makedirs(os.path.join(out_dir, "parts"), exist_ok=True)
    masks = [layer_mask(l, W, H) for l in layers]
    label = np.full((H, W), -1, np.int32)
    for i, m in enumerate(masks):
        label[m] = i
    sil = label >= 0

    # lineart: label boundaries; silhouette edges 255, interior edges per layer lineLevel (default 150)
    lab_r = np.roll(label, -1, 1)
    lab_d = np.roll(label, -1, 0)
    edge_r = label != lab_r
    edge_d = label != lab_d
    line = np.zeros((H, W), np.float32)
    for e, other in ((edge_r, lab_r), (edge_d, lab_d)):
        ys, xs = np.nonzero(e)
        a, b = label[ys, xs], other[ys, xs]
        outer = (a < 0) | (b < 0)
        front = np.maximum(a, b)
        lvl = np.array([layers[i].get("lineLevel", 150) if i >= 0 else 255 for i in range(len(layers))] + [255], np.float32)
        val = np.where(outer, 255.0, lvl[front])
        # interior edge only if the front layer wants a line
        want = np.array([layers[i].get("line", True) for i in range(len(layers))] + [True])
        val = np.where(outer | want[front], val, 0.0)
        line[ys, xs] = np.maximum(line[ys, xs], val)
    li = Image.fromarray(line.astype(np.uint8)).filter(ImageFilter.MaxFilter(3))
    # detail lines, clipped to the visible part of their layer
    det = Image.new("L", (W, H), 0)
    strokes = []  # (alpha HxW, rgb) painted into the init after the lights: grate bars, pleats, seams, hoof clefts
    for ln in brief.get("lines", []) + (brief.get("variants", {}).get(variant, {}).get("lines", []) if variant else []):
        tmp = Image.new("L", (W, H), 0)
        d = ImageDraw.Draw(tmp)
        ink = Image.new("L", (W, H), 0) if ln.get("initColor") else None
        di = ImageDraw.Draw(ink) if ink is not None else None
        if ln.get("kind") == "ellipse":
            pts = ellipse_pts(ln["c"], ln["rx"], ln["ry"], ln.get("rot", 0), 48)
            pts = pts + [pts[0]]
        else:
            pts = chaikin(ln["pts"], ln.get("smooth", 2), False)
        d.line(pts, fill=ln.get("level", 130), width=ln.get("width", 3), joint="curve")
        if di is not None:
            di.line(pts, fill=255, width=ln.get("initWidth", ln.get("width", 3)), joint="curve")
        t = np.asarray(tmp).astype(np.float32)
        names = ln.get("layer")
        vis = sil
        if names:
            names = names if isinstance(names, list) else [names]
            vis = np.isin(label, [i for i, l in enumerate(layers) if l["name"] in names])
            t = t * vis
        det = Image.fromarray(np.maximum(np.asarray(det), t).astype(np.uint8))
        if ink is not None:
            a_ink = np.asarray(ink).astype(np.float32) / 255.0 * vis * float(ln.get("initAlpha", 0.8))
            strokes.append((a_ink, np.array(hex_rgb(ln["initColor"]), np.float32)))
    for i, l in enumerate(layers):
        if l["kind"] != "taper" or not l.get("bands"):
            continue
        P = np.array(chaikin(l["pts"], l.get("smooth", 3), closed=False))
        seg = np.diff(P, axis=0)
        L = np.r_[0.0, np.cumsum(np.sqrt((seg ** 2).sum(1)))]
        tmp = Image.new("L", (W, H), 0)
        d = ImageDraw.Draw(tmp)
        for t0 in l["bands"]:
            for dt in (-0.025, 0.025):
                t = min(max(t0 + dt, 0.0), 1.0)
                j = int(np.searchsorted(L, t * L[-1]).clip(1, len(P) - 1))
                c = P[j]
                tv = P[j] - P[j - 1]
                tv = tv / max(np.linalg.norm(tv), 1e-6)
                nv = np.array([-tv[1], tv[0]])
                w = (l["w0"] + (l["w1"] - l["w0"]) * t) / 2.0 + 4
                d.line([tuple(c + nv * w), tuple(c - nv * w)], fill=l.get("bandLevel", 170), width=3)
        t = np.asarray(tmp).astype(np.float32) * (label == i)
        det = Image.fromarray(np.maximum(np.asarray(det), t).astype(np.uint8))
    lineart = np.maximum(np.asarray(li), np.asarray(det))
    Image.fromarray(lineart.astype(np.uint8)).save(os.path.join(out_dir, "lineart.png"))

    # depth: z + bulge * (blurred own mask - 1), composited by label; soft global blur
    depth = np.zeros((H, W), np.float32)
    shade = np.zeros((H, W), np.float32)
    for i, (l, m) in enumerate(zip(layers, masks)):
        vis = label == i
        if not vis.any():
            continue
        ys, xs = np.nonzero(m)
        size = math.sqrt(m.sum())
        b = blur(m.astype(np.float32), max(4.0, size / 5.0))
        b = np.clip(b * 1.6, 0, 1)
        z = float(l["z"]) + float(l.get("bulge", 40)) * (b - 1.0)
        depth[vis] = z[vis]
        # normal from the bulge gradient: light from upper left
        gy, gx = np.gradient(b)
        n = np.clip(-(gx * -0.55 + gy * -0.83) * size * 0.9, -1, 1)
        top = (ys.min(), ys.max())
        yy = np.arange(H, dtype=np.float32)[:, None] * np.ones((1, W), np.float32)
        under = np.clip((yy - top[0]) / max(1, top[1] - top[0]), 0, 1)
        s = 0.80 + 0.35 * n - 0.30 * under ** 1.5
        shade[vis] = s[vis]
    depth = np.asarray(Image.fromarray(np.clip(depth, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(3)))
    Image.fromarray(depth).save(os.path.join(out_dir, "depth.png"))

    # init: base colours * shade, AO along interior boundaries, seeded multi-scale noise, glows clipped to silhouette
    rng = np.random.default_rng(seed)
    col = np.zeros((H, W, 3), np.float32)
    for i, l in enumerate(layers):
        col[label == i] = hex_rgb(l["color"])
    interior = (np.asarray(li) > 0) & sil
    ao = 1.0 - 0.45 * blur(interior.astype(np.float32), 9) * 2.0
    noise = np.zeros((H, W), np.float32)
    for sc, amp in ((8, 0.10), (32, 0.08), (128, 0.06)):
        small = rng.standard_normal((H // sc + 2, W // sc + 2)).astype(np.float32)
        up = np.asarray(Image.fromarray(((small * 0.25 + 0.5).clip(0, 1) * 255).astype(np.uint8)).resize((W + 2 * sc, H + 2 * sc), Image.BICUBIC))
        noise += (up[:H, :W].astype(np.float32) / 255.0 - 0.5) * 2 * amp
    lum = np.clip(shade * np.clip(ao, 0.55, 1.0) * (1.0 + noise), 0.15, 1.6)
    img = np.where(sil[..., None], col * lum[..., None], bg)
    for lt in brief.get("lights", []):
        yy, xx = np.mgrid[0:H, 0:W]
        dist = np.sqrt((xx - lt["c"][0]) ** 2 + (yy - lt["c"][1]) ** 2) / float(lt["r"])
        a = np.clip(1.0 - dist, 0.0, 1.0) ** 1.6 * lt.get("strength", 0.9) * sil
        img = img * (1 - a[..., None]) + np.array(hex_rgb(lt["color"]), np.float32) * a[..., None]
    for a_ink, rgb in strokes:
        img = img * (1 - a_ink[..., None]) + rgb * a_ink[..., None]
    soft = Image.fromarray(np.clip(img + 0.5, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(brief.get("initBlur", 5)))
    sa = np.asarray(soft).astype(np.float32)
    # keep the background exactly flat (keyable): re-composite after the blur with a 2 px feather
    fm = blur(sil.astype(np.float32), 1.5)[..., None]
    out = sa * fm + bg * (1 - fm)
    Image.fromarray(np.clip(out + 0.5, 0, 255).astype(np.uint8)).save(os.path.join(out_dir, "init.png"))

    maskimg = np.zeros((H, W), np.uint8)
    for l, m in zip(layers, masks):
        if l.get("mask", True):
            maskimg[m] = 255
    Image.fromarray(maskimg).save(os.path.join(out_dir, "mask.png"))
    parts = {}
    for l, m in zip(layers, masks):
        parts[l["name"]] = parts.get(l["name"], np.zeros((H, W), bool)) | m
    for k, m in parts.items():
        Image.fromarray((m * 255).astype(np.uint8)).save(os.path.join(out_dir, "parts", k + ".png"))
    ys, xs = np.nonzero(maskimg)
    pts = {"canvas": [W, H], "bbox": [int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())],
           "feet_y": brief.get("feet_y", 930), "pivots": brief.get("pivots", {}), "lights": brief.get("lights", []),
           "bg": brief.get("bg", "#808080"), "variant": variant or "", "layers": [l["name"] for l in layers]}
    json.dump(pts, open(os.path.join(out_dir, "points.json"), "w"), indent=1)
    return maskimg


def portrait_alpha(mask, fill=0.9, feet_frac=0.94, out=400):
    """cut.py's transform applied to the mask alone (crop to bbox, long axis = fill*400, centred, feet at 376)."""
    ys, xs = np.nonzero(mask > 127)
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    body = Image.fromarray(mask[y0:y1, x0:x1])
    s = fill * out / max(body.width, body.height)
    body = body.resize((max(1, round(body.width * s)), max(1, round(body.height * s))), Image.LANCZOS)
    canvas = Image.new("L", (out, out), 0)
    px = (out - body.width) // 2
    py = min(round(out * feet_frac) - body.height, out - body.height)
    canvas.paste(body, (px, max(0, py)))
    return canvas, {"x0": int(x0), "y0": int(y0), "s": s, "px": px, "py": max(0, py)}


def v3_extras(mask, out, heroes, hero):
    port, tf = portrait_alpha(mask)
    port.save(os.path.join(out, "portrait-mask-400.png"))
    with open(os.path.join(out, "cut-transform.json"), "w") as f:
        json.dump(tf, f)
    small = np.asarray(port.resize((64, 64), Image.BOX)) > 127
    Image.fromarray((~small * 255).astype(np.uint8)).resize((256, 256), Image.NEAREST).save(os.path.join(out, "sil64.png"))
    res = {}
    if os.path.isdir(heroes):
        for fn in sorted(os.listdir(heroes)):
            if not fn.endswith("Large.png") or fn[:-9] == hero:  # the hero itself is the thing being replaced
                continue
            al = np.asarray(Image.open(os.path.join(heroes, fn)).convert("RGBA").getchannel("A").resize((64, 64), Image.BOX)) > 127
            res[fn[:-9]] = round(float((al & small).sum()) / float(max(1, (al | small).sum())), 3)
    with open(os.path.join(out, "iou64.json"), "w") as f:
        json.dump(res, f, indent=1, sort_keys=True)
    return tf, sorted(res.items(), key=lambda kv: -kv[1])[:6]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("hero")
    ap.add_argument("--out", default=os.path.join(ROOT, "imgWorkArea/hero-sd"))
    ap.add_argument("--brief", default=None)
    ap.add_argument("--variant", default=None, help="v3 briefs: apply brief variants.<V> and write blockin-<V>/")
    ap.add_argument("--heroes", default=os.path.join(ROOT, "public/assets/img/map"))
    a = ap.parse_args()
    bp = a.brief or os.path.join(HERE, "briefs", a.hero + ".json")
    with open(bp) as f:
        brief = json.load(f)
    v3 = int(brief.get("version", 0)) >= 3
    if a.variant and not v3:
        raise SystemExit("--variant needs a v3 brief (this one has no version >= 3)")
    if a.variant and a.variant != "B" and a.variant not in brief.get("variants", {}):
        raise SystemExit("brief has no variant %s (have: %s)" % (a.variant, ", ".join(brief.get("variants", {}))))
    out = os.path.join(a.out, a.hero, "blockin" + ("-" + a.variant if a.variant else ""))
    if not v3:
        pts = render_legacy(brief, out)
        print("blockin %s -> %s bbox %s" % (a.hero, out, pts["bbox"]))
        return
    var = a.variant if a.variant in brief.get("variants", {}) else None  # B = base, no overrides
    m = render_v3(brief, out, var, brief.get("seedBase", 7200))
    tf, top = v3_extras(m, out, a.heroes, a.hero)
    print("blockin %s -> %s variant %s transform %s iou64 top %s" % (a.hero, out, a.variant or "base", json.dumps(tf), top))


if __name__ == "__main__":
    sys.exit(main())
