#!/usr/bin/env python3
"""Masques de couverture de Pluton et de Charon : 1 là où la surface a été observée, 0 là où elle ne l'a jamais été.

Lors du survol de New Horizons (14 juillet 2015), l'hémisphère sud des deux corps était plongé dans la nuit polaire :
il n'a jamais été vu. Les cartes de Steve Albers comblent ce vide — d'un remplissage lisse et vraisemblable pour
Pluton, d'un aplat gris uni pour Charon. L'atlas le montre pour ce qu'il est (zone hachurée, src/shaders/body.ts) ;
ce script en trace la limite, longitude par longitude.

- Charon : l'aplat est un gris parfaitement uniforme (60, 60, 60), sans aucun détail.
- Pluton : le remplissage est très lisse, mais certaines régions floues de la face opposée (vues de loin, à basse
  résolution) le sont presque autant : un simple seuil ne suffit pas. On remonte donc chaque colonne depuis le pôle
  sud jusqu'à la première texture réelle ; ce qui est au sud est inconnu. La limite est ensuite lissée.

Le script affiche aussi l'albédo moyen (linéaire) de la partie observée : le ton neutre des zones hachurées.

Usage : python3 scripts/coverage-masks.py [dossier de sortie, par défaut public/textures/coverage]
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

W, H = 1024, 512
ROOT = Path(__file__).resolve().parent.parent
# longueur du fondu à la limite (pixels du masque ; 1024 px pour 360°, soit environ 2°)
RAMP = 6


def load(name):
    src = ROOT / 'public/textures/hi' / f'{name}.jpg'
    return np.asarray(Image.open(src).convert('RGB').resize((W, H), Image.LANCZOS), dtype=np.float32)


def gblur(a, sigma):
    """Flou gaussien séparable : périodique en longitude, bords prolongés en latitude."""
    r = int(3 * sigma)
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2)
    k /= k.sum()
    a = np.concatenate([a[:, -r:], a, a[:, :r]], axis=1)
    a = np.apply_along_axis(lambda row: np.convolve(row, k, mode='valid'), 1, a)
    a = np.concatenate([np.repeat(a[:1], r, axis=0), a, np.repeat(a[-1:], r, axis=0)], axis=0)
    return np.apply_along_axis(lambda col: np.convolve(col, k, mode='valid'), 0, a)


def energy(rgb, fine=0, coarse=2, spread=6):
    """Détail à une échelle donnée (entre `fine` et `coarse` pixels), moyenné sur un voisinage : 0 sur un aplat ou un
    remplissage lisse."""
    g = rgb.mean(axis=2)
    a = g if fine == 0 else gblur(g, fine)
    return gblur(np.abs(a - gblur(g, coarse)), spread)


def smooth_wrap(v, radius):
    """Lissage gaussien périodique (la longitude fait le tour)."""
    k = np.exp(-0.5 * (np.arange(-3 * radius, 3 * radius + 1) / radius) ** 2)
    k /= k.sum()
    pad = len(k) // 2
    ext = np.concatenate([v[-pad:], v, v[:pad]])
    return np.convolve(ext, k, mode='valid')


def median_wrap(v, radius):
    ext = np.concatenate([v[-radius:], v, v[:radius]])
    return np.array([np.median(ext[i : i + 2 * radius + 1]) for i in range(len(v))])


def limit_from_south(observed_rows):
    """Pour chaque colonne, la ligne la plus au sud encore observée, en remontant depuis le pôle sud."""
    limit = np.zeros(W)
    for x in range(W):
        col = observed_rows[:, x]
        ys = np.nonzero(col)[0]
        limit[x] = ys.max() if len(ys) else 0
    return limit


def mask_from_limit(limit):
    y = np.arange(H)[:, None]
    m = np.clip((limit[None, :] - y) / RAMP + 0.5, 0, 1)
    return m


def pluto():
    rgb = load('pluto')
    # texture réelle : détail fin (images du survol) ou détail de quelques dizaines de kilomètres (face opposée, vue
    # de loin) ; le remplissage, lui, est lisse à ces deux échelles. La recherche s'arrête au premier détail rencontré
    # en remontant du pôle sud.
    detail = (energy(rgb, 0, 2, 3) > 1.1) | (energy(rgb, 3, 12, 4) > 3.5)
    # garde-fous : le remplissage ne remonte nulle part au nord de 15° S ; au sud de 45° S, rien n'a pu être vu (nuit
    # polaire au sud de 38° S en 2015, Soleil à 51,5° N) — les dégradés du remplissage près du pôle ne comptent pas
    detail[: int(H * (90 + 15) / 180)] = True
    detail[int(H * (90 + 45) / 180) :] = False
    coarse = limit_from_south(detail)
    # la mesure du détail, moyennée, déborde sur le remplissage (que l'auteur a fondu vers le blanc au bord des
    # données) : limite recalée vers le nord. Là où les images nettes du survol s'arrêtent près de cette limite (sous
    # le cœur, Spoutnik Planitia), elle se cale sur leur dernier pixel net ; plus loin au-dessus, c'est qu'une bande
    # moins nette mais réelle les prolonge (bas de Cthulhu), et elle est gardée.
    sharp = energy(rgb, 0, 1.5, 1.5) > 5.0
    limit = coarse - 18
    for x in range(W):
        c = int(coarse[x])
        ys = np.nonzero(sharp[c - 30 : c + 1, x])[0]
        if len(ys):
            limit[x] = c - 30 + ys.max() - 2
    limit = np.minimum(limit, coarse - 8)
    limit = smooth_wrap(median_wrap(limit, 12), 4)
    return rgb, mask_from_limit(limit)


def charon():
    rgb = load('charon')
    # le gris seul (le détail moyenné déborde de quelques pixels sur l'aplat, au bord des données)
    flat = np.abs(rgb - 60).max(axis=2) <= 4
    limit = limit_from_south(~flat)
    limit = smooth_wrap(median_wrap(limit, 4), 2)
    return rgb, mask_from_limit(limit)


def mean_albedo(rgb, mask):
    """Albédo moyen (linéaire, sRGB décodé) de la partie observée."""
    lin = (rgb / 255.0) ** 2.2
    w = (mask > 0.99)[..., None]
    return (lin * w).sum(axis=(0, 1)) / w.sum()


def main(out_dir):
    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    for name, make in (('pluto', pluto), ('charon', charon)):
        rgb, mask = make()
        Image.fromarray((mask * 255).round().astype(np.uint8), 'L').save(out / f'{name}.png', optimize=True)
        tone = mean_albedo(rgb, mask)
        unseen = 1 - mask.mean()
        print(f'{name}: {out / (name + ".png")} — inconnu {unseen:.0%} de la carte, albédo moyen observé {tone.round(3).tolist()}')


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else ROOT / 'public/textures/coverage')
