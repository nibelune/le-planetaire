#!/usr/bin/env python3
"""Convertit le fond de ciel NASA/SVS « Deep Star Maps 2020 » (EXR linéaire, coordonnées galactiques)
en image 8 bits sRGB, que fetch-assets.mjs redimensionne ensuite en JPEG.

L'EXR contient la lumière diffuse de la Voie lactée et les étoiles plus faibles que le catalogue Tycho-2 :
les étoiles brillantes n'y figurent pas, l'application les dessine d'après le Yale Bright Star Catalog.
Les valeurs sont linéaires (0 à 1, médiane ≈ 0,0014) : elles sont multipliées par EXPOSURE avant
l'encodage sRGB pour exploiter les 8 bits, et le gain du manifeste compense à l'affichage.

Usage : python3 scripts/nasa-milkyway.py <entrée.exr> <sortie.png>
"""
import os
import sys

os.environ.setdefault("OPENCV_IO_ENABLE_OPENEXR", "1")

import cv2  # noqa: E402
import numpy as np  # noqa: E402

EXPOSURE = 5.0
ROWS = 512  # traitement par bandes : l'image 8k en flottants occuperait plus de 1 Go


def main(src, dst):
    img = cv2.imread(src, cv2.IMREAD_UNCHANGED)
    if img is None:
        raise SystemExit(f"lecture impossible : {src}")
    out = np.empty(img.shape[:2] + (3,), np.uint8)
    for y in range(0, img.shape[0], ROWS):
        lin = np.clip(img[y : y + ROWS, :, :3].astype(np.float32) * EXPOSURE, 0, 1)
        srgb = np.where(lin <= 0.0031308, lin * 12.92, 1.055 * np.power(lin, 1 / 2.4) - 0.055)
        out[y : y + ROWS] = np.clip(srgb * 255 + 0.5, 0, 255).astype(np.uint8)
    # OpenCV lit et écrit en BGR : l'ordre des canaux est conservé
    if not cv2.imwrite(dst, out):
        raise SystemExit(f"écriture impossible : {dst}")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
