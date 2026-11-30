"""Rig-gap and pivot report for a v3 block-in output dir (imgWorkArea/hero-sd/<hero>/blockin-<V>).

  python -I tools/assets/hero-sd/gaps.py <out_dir> <brief.json>

For each pair of separately animated parts, the minimum distance (canvas px and portrait px) between their VISIBLE pixels
(the z-ordered label map is approximated from parts/ in points.json layer order), plus every pivot mapped into the 400 px
portrait space with cut-transform.json. numpy + Pillow only.
"""
import json
import os
import sys

import numpy as np
from PIL import Image


def boundary(m):
    e = m & ~(np.roll(m, 1, 0) & np.roll(m, -1, 0) & np.roll(m, 1, 1) & np.roll(m, -1, 1))
    ys, xs = np.nonzero(e)
    return np.stack([xs, ys], 1).astype(np.float32)


def min_dist(a, b):
    if not len(a) or not len(b):
        return float("nan"), None
    best, arg = 1e9, None
    for i in range(0, len(a), 512):
        d = ((a[i:i + 512, None, :] - b[None, :, :]) ** 2).sum(-1)
        j = np.unravel_index(int(d.argmin()), d.shape)
        if d[j] < best:
            best, arg = float(d[j]), (a[i + j[0]].tolist(), b[j[1]].tolist())
    return best ** 0.5, arg


def main():
    out, brief_path = sys.argv[1], sys.argv[2]
    pts = json.load(open(os.path.join(out, "points.json")))
    tf = json.load(open(os.path.join(out, "cut-transform.json")))
    order = []
    for n in pts["layers"]:
        if n not in order:
            order.append(n)
    # visible = painted last wins, using the layer list order (same rule as the renderer)
    H, W = pts["canvas"][1], pts["canvas"][0]
    label = np.full((H, W), "", object)
    # rebuild from per-layer order: parts/ hold the union per name, so walk the layer list and paint names in order
    masks = {n: np.asarray(Image.open(os.path.join(out, "parts", n + ".png"))) > 127 for n in order}
    vis = {n: np.zeros((H, W), bool) for n in order}
    owner = np.full((H, W), -1, np.int32)
    for i, n in enumerate(pts["layers"]):
        owner[masks[n]] = order.index(n)
    for k, n in enumerate(order):
        vis[n] = owner == k
    pairs = [("leg_fore_near", "leg_fore_far"), ("leg_hind_near", "leg_hind_far"), ("leg_fore_far", "head"),
             ("leg_fore_near", "head"), ("tail", "leg_hind_near"), ("tail", "torso"), ("leg_hind_far", "leg_fore_near"),
             ("leg_fore_far", "nose_ring")]
    s = tf["s"]
    res = {}
    for a, b in pairs:
        if a not in vis or b not in vis:
            continue
        d, at = min_dist(boundary(vis[a]), boundary(vis[b]))
        res[a + "|" + b] = {"canvas": round(d, 1), "portrait": round(d * s, 1), "at": at}
    # gaps between the legs measured on rows (cannon and hoof level)
    rows = {}
    for y in (780, 820, 860, 890):
        xs = np.nonzero(owner[y] >= 0)[0]
        runs = []
        if len(xs):
            start = xs[0]
            for p, q in zip(xs[:-1], xs[1:]):
                if q != p + 1:
                    runs.append([int(start), int(p)])
                    start = q
            runs.append([int(start), int(xs[-1])])
        rows[y] = runs
    piv = {k: [round((v[0] - tf["x0"]) * s + tf["px"], 1), round((v[1] - tf["y0"]) * s + tf["py"], 1)]
           for k, v in pts["pivots"].items()}
    print(json.dumps({"bbox": pts["bbox"]})); [print(k, v) for k, v in res.items()]; print("rows", json.dumps(rows)); print("pivots400", json.dumps(piv))


if __name__ == "__main__":
    sys.exit(main())
