import { Group, Vector3 } from 'three'
import { DEG } from '../astro/constants'
import { eqjToScene, raDecToEqj } from '../astro/frames'
import { fetchOk } from '../data/load'
import type { Localized } from '../data/types'
import { FatLine, LINE_MODE } from './FatLine'

/** Rayon du ciel autour de la caméra (u) : au-delà de toute la scène, en deçà des étoiles. */
const SKY_R = 2e6
/** Écart laissé autour des étoiles aux extrémités des segments, comme sur les cartes du ciel. */
const GAP = 0.3 * DEG

export interface ConstellationLabel {
  id: string
  name: Localized
  /** direction du nom (scène, unitaire) */
  dir: Vector3
}

/**
 * Figures des principales constellations (public/data/constellations.json, écrit par scripts/constellations.mjs) :
 * segments tracés à l'infini entre les étoiles du catalogue, centrés sur la caméra comme le reste du ciel.
 * Un segment de ciel se projette en ligne droite, comme le grand cercle qu'il sous-tend.
 */
export class Constellations {
  readonly group = new Group()
  readonly line: FatLine
  /** léger halo autour des traits : même géométrie, ligne large au profil gaussien */
  readonly halo: FatLine
  labels: ConstellationLabel[] = []

  constructor() {
    // bleu clair peu saturé, comme sur une carte du ciel : se lit sur le ciel noir comme sur la bande de la Voie lactée
    this.line = new FatLine({ color: '#b3c4ea', width: 1, opacity: 0, mode: LINE_MODE.plain })
    this.line.renderOrder = -998
    this.halo = new FatLine({ color: '#bccbff', width: 6, opacity: 0, mode: LINE_MODE.plain, soft: true })
    this.halo.geometry.dispose()
    this.halo.geometry = this.line.geometry
    this.halo.renderOrder = -999
    this.group.add(this.halo, this.line)
    this.group.visible = false
  }

  get loaded(): boolean {
    return this.labels.length > 0
  }

  async load(base: string): Promise<void> {
    const res = await fetchOk(base + 'data/constellations.json')
    const figures = (await res.json()) as { id: string; name: Localized; lines: [number, number][][]; label: [number, number] }[]
    const dir = (ra: number, dec: number) => {
      const v = raDecToEqj(ra, dec, new Vector3())
      return eqjToScene(v.x, v.y, v.z, v).normalize()
    }
    const starts: number[] = []
    const ends: number[] = []
    const a = new Vector3()
    const b = new Vector3()
    for (const f of figures) {
      for (const line of f.lines) {
        for (let k = 0; k + 1 < line.length; k++) {
          const p = dir(line[k][0], line[k][1])
          const q = dir(line[k + 1][0], line[k + 1][1])
          const theta = Math.acos(Math.min(1, Math.max(-1, p.dot(q))))
          if (theta < 1e-6) continue
          // segment raccourci aux deux bouts, le long du grand cercle (moins pour les segments courts :
          // le baudrier d'Orion ne fait que 1,4°)
          const gap = Math.min(GAP, theta * 0.12)
          slerp(p, q, theta, gap / theta, a).multiplyScalar(SKY_R)
          slerp(p, q, theta, 1 - gap / theta, b).multiplyScalar(SKY_R)
          starts.push(a.x, a.y, a.z)
          ends.push(b.x, b.y, b.z)
        }
      }
    }
    this.line.setSegments(new Float32Array(starts), new Float32Array(ends), starts.length / 3)
    this.labels = figures.map((f) => ({ id: f.id, name: f.name, dir: dir(f.label[0], f.label[1]) }))
  }

  /** camPos : position de la caméra (relative à l'origine) ; weight : poids du calque. */
  update(camPos: Vector3, weight: number, pixelRatio: number): void {
    this.group.visible = this.loaded && weight > 0.003
    if (!this.group.visible) return
    this.group.position.copy(camPos)
    // en retrait des orbites des planètes (passes/orbits.ts), qui doivent primer
    this.line.uniforms.uOpacity.value = 0.11 * weight
    this.line.uniforms.uWidth.value = 1 * pixelRatio
    this.halo.uniforms.uOpacity.value = 0.013 * weight
    this.halo.uniforms.uWidth.value = 5 * pixelRatio
  }

  /** Position (relative à l'origine) du nom d'une figure, sur le ciel autour de la caméra. */
  labelPosition(l: ConstellationLabel, camPos: Vector3, out: Vector3): Vector3 {
    return out.copy(l.dir).multiplyScalar(SKY_R).add(camPos)
  }

  dispose(): void {
    this.line.dispose()
    // géométrie partagée avec le trait : seul le matériau du halo reste à libérer
    this.halo.material.dispose()
  }
}

/** Point du grand cercle de p à q (unitaires, séparés de θ) à la fraction t. */
function slerp(p: Vector3, q: Vector3, theta: number, t: number, out: Vector3): Vector3 {
  const s = Math.sin(theta)
  return out.copy(p).multiplyScalar(Math.sin((1 - t) * theta) / s).addScaledVector(q, Math.sin(t * theta) / s)
}
