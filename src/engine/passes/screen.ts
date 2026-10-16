import { Vector3, type PerspectiveCamera } from 'three'
import type { BodyNode } from '../BodyNode'

/**
 * Taille minimale à l'écran (rayon, px) par type de corps, selon son rayon (km) : rien ne disparaît en vue lointaine.
 * Le Soleil garde toujours plus de deux fois le minimum de Jupiter, et dépasse Saturne et ses anneaux : de loin, les
 * planètes grossies ne paraissent jamais plus grandes que lui.
 */
const MIN_PX: Record<string, (r: number) => number> = {
  star: () => 12,
  planet: (r) => 2.6 + 1.5 * Math.log10(1 + r / 2000),
  dwarf: () => 2.0,
  asteroid: () => 1.4,
  kbo: () => 1.4,
  moon: (r) => (r > 150 ? 1.6 + 0.9 * Math.log10(1 + r / 300) : 1.0),
  comet: () => 1.0,
  spacecraft: () => 0,
  satellite: () => 0,
  lander: () => 0,
  region: () => 0,
}
const DEFAULT_MIN_PX = () => 1

const _v = new Vector3()
const _proj = new Vector3()
const _nrm = new Vector3()
const _toCam = new Vector3()
const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** Projection écran, distance caméra et rayon apparent (grossi au besoin) de chaque corps. */
export function projectNodes(nodes: BodyNode[], camera: PerspectiveCamera, origin: Vector3, viewport: { w: number; h: number }): void {
  const tanHalf = Math.tan((camera.fov * Math.PI) / 360)
  const camPos = camera.position
  for (const n of nodes) {
    if (!n.valid) {
      n.onScreen = false
      n.inFront = false
      n.fade = 0
      continue
    }
    _v.copy(n.display).sub(origin)
    n.camDist = Math.max(1e-12, _v.distanceTo(camPos))
    n.pxPerUnit = viewport.h / (2 * n.camDist * tanHalf)
    const minPx = (MIN_PX[n.kind] ?? DEFAULT_MIN_PX)(n.def.radiusKm)
    n.displayRadius = Math.max(n.baseRadius, minPx / n.pxPerUnit)
    _proj.copy(_v).project(camera)
    n.inFront = _proj.z < 1 && _proj.z > -1
    n.onScreen = n.inFront && Math.abs(_proj.x) < 1.2 && Math.abs(_proj.y) < 1.2
    n.sx = (_proj.x * 0.5 + 0.5) * viewport.w
    n.sy = (-_proj.y * 0.5 + 0.5) * viewport.h
    n.sr = n.displayRadius * n.pxPerUnit
    n.depth = n.camDist
    // engin posé : visible seulement du côté de l'astre tourné vers la caméra
    if (n.def.kind === 'lander' && n.parent) {
      _nrm.subVectors(n.display, n.parent.display)
      _toCam.subVectors(camPos, _v)
      const c = _nrm.dot(_toCam) / Math.max(1e-30, _nrm.length() * _toCam.length())
      n.horizon = smoothstep(-0.01, 0.06, c)
    }
  }
}
