#!/usr/bin/env python3
"""Retire du panorama ESO (S. Brunier, eso0932a) les planètes photographiées lors de la prise de vue.

Le panorama date de 2008-2009 : Vénus (Verseau) et Jupiter (Sagittaire) y apparaissent comme des
« étoiles » très brillantes à des positions où le ciel n'en contient aucune. Chacune est effacée par
clonage adouci d'un champ d'étoiles voisin pris à la même latitude galactique.

Usage : python3 scripts/clean-milkyway.py <entrée.jpg> <sortie.jpg>
"""
import sys

import numpy as np
from PIL import Image

# (longitude galactique l, latitude b, rayon en degrés, décalage de la source du clone en degrés de l)
PLANETS = [
    (68.9, -58.3, 3.9, 9.0),  # Vénus (Verseau) : aigrettes étendues
    (13.5, -16.5, 2.2, -6.0),  # Jupiter (Sagittaire)
]


def main(src, dst):
    img = np.asarray(Image.open(src).convert("RGB"), dtype=np.float32)
    H, W, _ = img.shape
    out = img.copy()
    for l, b, radius_deg, shift_deg in PLANETS:
        cx = (0.5 - l / 360.0) * W
        cy = (0.5 - b / 180.0) * H
        # localise précisément le cœur saturé autour de la position attendue
        rs = int(0.8 / 360.0 * W)
        x0, y0 = int(cx) - rs, int(cy) - rs
        lum = img[y0 : y0 + 2 * rs, x0 : x0 + 2 * rs].mean(axis=2)
        iy, ix = np.unravel_index(np.argmax(lum), lum.shape)
        cx, cy = x0 + ix, y0 + iy
        r = radius_deg / 360.0 * W
        shift = int(round(shift_deg / 360.0 * W))
        # fenêtre locale : poids adouci, champ donneur pris à la même latitude (raccord circulaire en l)
        R = int(np.ceil(r)) + 2
        ys = np.arange(cy - R, cy + R + 1)
        xs = np.arange(cx - R, cx + R + 1)
        gy, gx = np.meshgrid(ys - cy, xs - cx, indexing="ij")
        d = np.hypot(gx, gy)
        weight = np.clip((r - d) / (0.35 * r), 0.0, 1.0)
        weight = (weight * weight * (3 - 2 * weight))[..., None]
        donor = img[np.ix_(ys, (xs + shift) % W)]
        target = np.ix_(ys, xs % W)
        out[target] = out[target] * (1 - weight) + donor * weight
        print(f"  planète effacée en l={l}°, b={b}° (pixel {cx},{cy}, rayon {r:.0f} px)")
    Image.fromarray(np.clip(np.rint(out), 0, 255).astype(np.uint8), "RGB").save(dst, quality=95, subsampling=0)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
