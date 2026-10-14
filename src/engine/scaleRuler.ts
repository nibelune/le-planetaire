export interface RulerTick {
  /** distance au centre, dans l'unité de la règle */
  v: number
  /** position sur la règle (px) */
  px: number
}

/** longueur maximale de la règle graduée (px) */
export const RULER_MAX_PX = 170

/**
 * Graduations d'une règle non linéaire (distances compressées) : valeurs rondes (1, 2, 5 × 10ⁿ, n ≥ minExp)
 * tenant dans la règle, au plus quatre, espacées d'au moins 30 px en partant de la plus grande, plus le zéro.
 * `px` donne la position à l'écran d'une valeur (Infinity si hors domaine). Null si aucune ne tient.
 */
export function rulerTicks(px: (v: number) => number, minExp = -2): RulerTick[] | null {
  const fit: RulerTick[] = []
  for (let e = minExp; e <= 4; e++) {
    for (const m of [1, 2, 5]) {
      const v = Number((m * 10 ** e).toPrecision(1))
      const p = px(v)
      if (p > 0 && p <= RULER_MAX_PX) fit.push({ v, px: p })
    }
  }
  if (!fit.length) return null
  const out = [fit[fit.length - 1]]
  for (let i = fit.length - 2; i >= 0 && out.length < 4; i--) {
    if (out[out.length - 1].px - fit[i].px >= 30 && fit[i].px >= 26) out.push(fit[i])
  }
  out.push({ v: 0, px: 0 })
  return out.reverse()
}
