import { Vector3 } from 'three'
import { TAU } from './constants'

/** Résout l'équation de Kepler M = E − e·sin E (elliptique). */
export function solveKepler(M: number, e: number): number {
  M = ((M % TAU) + TAU) % TAU
  if (M > Math.PI) M -= TAU
  // Démarrage de Danby : converge pour toute excentricité elliptique
  let E = M + 0.85 * e * (M >= 0 ? 1 : -1)
  for (let k = 0; k < 50; k++) {
    const f = E - e * Math.sin(E) - M
    const d = 1 - e * Math.cos(E)
    const dE = f / d
    E -= dE
    if (Math.abs(dE) < 1e-14) break
  }
  return E
}

/** Résout M = e·sinh H − H (hyperbolique). */
export function solveKeplerHyperbolic(M: number, e: number): number {
  let H = Math.asinh(M / e)
  for (let k = 0; k < 60; k++) {
    const f = e * Math.sinh(H) - H - M
    const d = e * Math.cosh(H) - 1
    const dH = f / d
    H -= dH
    if (Math.abs(dH) < 1e-14) break
  }
  return H
}

/**
 * Éléments képlériens « canoniques » : orientation par i, Ω, ω (radians) dans un plan de référence ;
 * forme et phase par (q, e) et un temps de passage au péricentre tp — formulation valable pour toute excentricité.
 */
export interface Orbit {
  /** distance au péricentre (km) */
  q: number
  e: number
  i: number
  node: number
  w: number
  /** date (JD) d'un passage au péricentre */
  tp: number
  /** paramètre gravitationnel (km³/j²) si mouvement moyen non imposé */
  mu: number
  /** mouvement moyen imposé (rad/j), prioritaire sur mu pour les orbites elliptiques */
  n?: number
  /** dérivées séculaires (rad/j) */
  wDot?: number
  nodeDot?: number
  /** époque de référence pour les dérivées séculaires */
  epoch?: number
}

export function semiMajorAxis(o: Orbit): number {
  return o.e < 1 ? o.q / (1 - o.e) : o.e > 1 ? o.q / (1 - o.e) : Infinity
}

export function meanMotion(o: Orbit): number {
  if (o.n) return o.n
  const a = Math.abs(semiMajorAxis(o))
  return Math.sqrt(o.mu / (a * a * a))
}

export function period(o: Orbit): number {
  return o.e < 1 ? TAU / meanMotion(o) : Infinity
}

/** Position dans le plan orbital (x vers le péricentre), en km. Retourne aussi l'anomalie vraie. */
export function perifocal(o: Orbit, jd: number, out: Vector3): number {
  const dt = jd - o.tp
  const e = o.e
  if (e < 0.999999) {
    const a = o.q / (1 - e)
    const E = solveKepler(meanMotion(o) * dt, e)
    const cosE = Math.cos(E)
    const sinE = Math.sin(E)
    out.set(a * (cosE - e), a * Math.sqrt(1 - e * e) * sinE, 0)
  } else if (e > 1.000001) {
    const a = o.q / (e - 1)
    const n = Math.sqrt(o.mu / (a * a * a))
    const H = solveKeplerHyperbolic(n * dt, e)
    out.set(a * (e - Math.cosh(H)), a * Math.sqrt(e * e - 1) * Math.sinh(H), 0)
  } else {
    // Parabolique : équation de Barker
    const W = 3 * Math.sqrt(o.mu / (2 * o.q * o.q * o.q)) * dt
    const Y = Math.cbrt(W + Math.sqrt(W * W + 1))
    const s = Y - 1 / Y
    out.set(o.q * (1 - s * s), 2 * o.q * s, 0)
  }
  return Math.atan2(out.y, out.x)
}

/** Angles d'orientation à la date jd (avec précession séculaire). */
export function orientationAt(o: Orbit, jd: number): { node: number; w: number } {
  const dt = jd - (o.epoch ?? o.tp)
  return { node: o.node + (o.nodeDot ?? 0) * dt, w: o.w + (o.wDot ?? 0) * dt }
}

/** Rotation plan orbital → plan de référence (Rz(Ω)·Rx(i)·Rz(ω)), appliquée en place. */
export function rotateToReference(v: Vector3, i: number, node: number, w: number): Vector3 {
  const cw = Math.cos(w), sw = Math.sin(w)
  const cn = Math.cos(node), sn = Math.sin(node)
  const ci = Math.cos(i), si = Math.sin(i)
  const x1 = cw * v.x - sw * v.y
  const y1 = sw * v.x + cw * v.y
  const z1 = v.z
  const x2 = x1
  const y2 = ci * y1 - si * z1
  const z2 = si * y1 + ci * z1
  return v.set(cn * x2 - sn * y2, sn * x2 + cn * y2, z2)
}

/** Position (km) dans le plan de référence. */
export function orbitPosition(o: Orbit, jd: number, out: Vector3): Vector3 {
  perifocal(o, jd, out)
  const { node, w } = orientationAt(o, jd)
  return rotateToReference(out, o.i, node, w)
}

/** Construit une orbite depuis des éléments classiques (a en km, angles en degrés, M à l'époque). */
export function orbitFromMeanElements(p: {
  a: number
  e: number
  iDeg: number
  nodeDeg: number
  wDeg: number
  MDeg: number
  epoch: number
  periodDays?: number
  mu?: number
  wPeriodDays?: number
  nodePeriodDays?: number
  nodeRegresses?: boolean
}): Orbit {
  const DEG = Math.PI / 180
  const n = p.periodDays ? TAU / p.periodDays : Math.sqrt((p.mu ?? 1) / (p.a * p.a * p.a))
  const M = p.MDeg * DEG
  return {
    q: p.a * (1 - p.e),
    e: p.e,
    i: p.iDeg * DEG,
    node: p.nodeDeg * DEG,
    w: p.wDeg * DEG,
    tp: p.epoch - M / n,
    mu: p.mu ?? n * n * p.a * p.a * p.a,
    n,
    wDot: p.wPeriodDays ? TAU / p.wPeriodDays : 0,
    nodeDot: p.nodePeriodDays ? (p.nodeRegresses === false ? 1 : -1) * (TAU / p.nodePeriodDays) : 0,
    epoch: p.epoch,
  }
}

/** Éléments osculateurs depuis un état (r en km, v en km/j) dans un repère donné. */
export function orbitFromState(r: Vector3, v: Vector3, mu: number, jd: number): Orbit {
  const h = new Vector3().crossVectors(r, v)
  const rn = r.length()
  const evec = new Vector3()
    .crossVectors(v, h)
    .divideScalar(mu)
    .sub(r.clone().divideScalar(rn))
  const e = evec.length()
  const i = Math.acos(Math.min(1, Math.max(-1, h.z / h.length())))
  const nvec = new Vector3(-h.y, h.x, 0)
  const nn = nvec.length()
  let node = nn > 1e-12 ? Math.acos(Math.min(1, Math.max(-1, nvec.x / nn))) : 0
  if (nvec.y < 0) node = TAU - node
  let w: number
  if (nn > 1e-12 && e > 1e-9) {
    w = Math.acos(Math.min(1, Math.max(-1, nvec.dot(evec) / (nn * e))))
    if (evec.z < 0) w = TAU - w
  } else if (e > 1e-9) {
    w = Math.atan2(evec.y, evec.x) - node
  } else {
    w = 0
  }
  // anomalie vraie
  let nu: number
  if (e > 1e-9) {
    nu = Math.acos(Math.min(1, Math.max(-1, evec.dot(r) / (e * rn))))
    if (r.dot(v) < 0) nu = TAU - nu
  } else {
    // orbite circulaire : argument de latitude depuis le nœud (ou l'axe x)
    const ref = nn > 1e-12 ? nvec.clone().divideScalar(nn) : new Vector3(1, 0, 0)
    nu = Math.acos(Math.min(1, Math.max(-1, ref.dot(r) / rn)))
    if (r.z < 0 || (nn <= 1e-12 && r.y < 0)) nu = TAU - nu
  }
  const p = h.lengthSq() / mu
  const q = p / (1 + e)
  let tp: number
  if (e < 1) {
    const a = q / (1 - e)
    const n = Math.sqrt(mu / (a * a * a))
    const E = 2 * Math.atan2(Math.sqrt(1 - e) * Math.sin(nu / 2), Math.sqrt(1 + e) * Math.cos(nu / 2))
    const M = E - e * Math.sin(E)
    tp = jd - M / n
  } else {
    const a = q / (e - 1)
    const n = Math.sqrt(mu / (a * a * a))
    const H = 2 * Math.atanh(Math.sqrt((e - 1) / (e + 1)) * Math.tan(nu / 2))
    const M = e * Math.sinh(H) - H
    tp = jd - M / n
  }
  return { q, e, i, node, w, tp, mu }
}
