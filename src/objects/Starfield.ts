import {
  BackSide,
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  Matrix4,
  Mesh,
  Points,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from 'three'
import { DEG } from '../astro/constants'
import { eqjToScene, raDecToEqj } from '../astro/frames'
import type { TextureStore } from '../engine/textures'
import { MILKYWAY_FRAG, MILKYWAY_VERT, STARS_FRAG, STARS_VERT } from '../shaders/sky'
import { fetchOk } from '../data/load'
import { BOOT_DATA } from '../engine/bootAssets'

/** Description d'un panorama du ciel (écrite par scripts/fetch-assets.mjs dans le manifeste). */
interface SkyMeta {
  frame: 'galactic'
  /** carte retournée de 180° : longitude croissante vers la droite, sud en haut */
  southUp: boolean
  /** luminosité de référence */
  gain: number
  /** correction d'une dominante bleue (0 à 1) */
  warm: number
}

/**
 * Renfort des étoiles ponctuelles du panorama par rapport à sa lueur diffuse (MILKYWAY_FRAG), sur la carte 8k
 * seulement : sur la 2k (démarrage, qualité moyenne), les étoiles sont fondues par paquets et le renfort ferait du grain.
 */
const STAR_BOOST = 1.8

/** Ancienne carte Solar System Scope (très sombre, retournée) si le manifeste ne précise rien. */
const DEFAULT_SKY: SkyMeta = { frame: 'galactic', southUp: true, gain: 2.5, warm: 1 }

/** Étoiles faibles (Hipparcos, jusqu'à la magnitude 9) : fichier binaire écrit par scripts/faint-stars.mjs. */
const FAINT_STARS = 'data/faint-stars.bin'
/** durée de l'apparition en fondu des étoiles faibles, chargées après le démarrage (s) */
const FAINT_FADE_S = 2

export interface StarName {
  index: number
  name: string
  dir: Vector3
  mag: number
}

interface StarArrays {
  /** directions (axes de la scène) */
  pos: Float32Array
  /** magnitudes V */
  mag: Float32Array
  /** températures de couleur (K) */
  temp: Float32Array
}

/**
 * Décode le fichier des étoiles faibles : n étoiles rangées par champ, 6 octets par étoile (Uint16 ascension droite,
 * Int16 déclinaison, Uint8 magnitude × 20, Uint8 température / 100 K).
 */
export function decodeFaintStars(buf: ArrayBuffer): StarArrays {
  const n = Math.floor(buf.byteLength / 6)
  const ra = new Uint16Array(buf, 0, n)
  const dec = new Int16Array(buf, 2 * n, n)
  const bytes = new Uint8Array(buf, 4 * n, 2 * n)
  const out: StarArrays = { pos: new Float32Array(n * 3), mag: new Float32Array(n), temp: new Float32Array(n) }
  const v = new Vector3()
  for (let i = 0; i < n; i++) {
    raDecToEqj((ra[i] / 65536) * 2 * Math.PI, (dec[i] / 32767) * (Math.PI / 2), v)
    eqjToScene(v.x, v.y, v.z, v)
    out.pos.set([v.x, v.y, v.z], i * 3)
    out.mag[i] = bytes[i] / 20
    out.temp[i] = bytes[n + i] * 100
  }
  return out
}

/**
 * Fond de ciel : panorama de la Voie lactée, étoiles du Yale Bright Star Catalog (toutes celles visibles à l'œil nu,
 * dès le démarrage) et étoiles faibles du catalogue Hipparcos (chargées ensuite, en fondu).
 */
export class Starfield {
  readonly group = new Group()
  milkyway?: Mesh<SphereGeometry, ShaderMaterial>
  stars?: Points<BufferGeometry, ShaderMaterial>
  faint?: Points<BufferGeometry, ShaderMaterial>
  names: StarName[] = []
  private sky: SkyMeta

  constructor(store: TextureStore) {
    const map = store.get('milkyway')
    this.sky = { ...DEFAULT_SKY, ...((store.manifest.milkyway as { sky?: Partial<SkyMeta> } | undefined)?.sky ?? {}) }
    if (map) {
      const mat = new ShaderMaterial({
        vertexShader: MILKYWAY_VERT,
        fragmentShader: MILKYWAY_FRAG,
        uniforms: { uMap: { value: map }, uBrightness: { value: this.sky.gain }, uWarm: { value: this.sky.warm }, uStarBoost: { value: 1 } },
        side: BackSide,
        depthWrite: false,
      })
      this.milkyway = new Mesh(new SphereGeometry(1, 96, 48), mat)
      this.milkyway.renderOrder = -1000
      this.milkyway.frustumCulled = false
      // Panorama équirectangulaire en coordonnées galactiques, centre galactique au milieu.
      // Repère du maillage : X = centre galactique, Y = pôle nord galactique, Z = X × Y.
      // Une carte retournée de 180° (longitude vers la droite, sud en haut — cas de Solar System
      // Scope, où les Nuages de Magellan apparaissent au-dessus de la bande) revient à inverser le pôle.
      const ex = raDecToEqj(266.40510 * DEG, -28.93617 * DEG, new Vector3())
      eqjToScene(ex.x, ex.y, ex.z, ex)
      const ngp = raDecToEqj(192.85948 * DEG, 27.12825 * DEG, new Vector3())
      const ey = eqjToScene(ngp.x, ngp.y, ngp.z, new Vector3())
      if (this.sky.southUp) ey.negate()
      const ez = new Vector3().crossVectors(ex, ey).normalize()
      this.milkyway.matrixAutoUpdate = false
      this.milkyway.matrix.copy(new Matrix4().makeBasis(ex, ey, ez))
      this.group.add(this.milkyway)
      store.onUpgrade((id, tex) => {
        if (id !== 'milkyway') return
        mat.uniforms.uMap.value = tex
        // carte 8k : ses étoiles, une par pixel, peuvent être renforcées
        mat.uniforms.uStarBoost.value = STAR_BOOST
      })
    }
  }

  /** `load` : téléchargement du catalogue (par défaut un simple fetch ; le moteur y suit la barre de chargement). */
  async loadStars(base: string, pixelRatio: number, load: (url: string) => Promise<Response> = fetchOk): Promise<void> {
    const res = await load(base + BOOT_DATA.stars)
    const json = (await res.json()) as { stars: [number, number, number, number][]; names: [number, string][] }
    const n = json.stars.length
    const pos = new Float32Array(n * 3)
    const mag = new Float32Array(n)
    const temp = new Float32Array(n)
    const v = new Vector3()
    json.stars.forEach(([ra, dec, m, k], i) => {
      raDecToEqj(ra, dec, v)
      eqjToScene(v.x, v.y, v.z, v)
      pos.set([v.x, v.y, v.z], i * 3)
      mag[i] = m
      temp[i] = k
    })
    this.stars = this.points({ pos, mag, temp }, pixelRatio, 1)
    this.names = json.names.map(([index, name]) => ({
      index,
      name,
      dir: new Vector3(pos[index * 3], pos[index * 3 + 1], pos[index * 3 + 2]),
      mag: mag[index],
    }))
  }

  /** Étoiles faibles, après le démarrage : elles apparaissent en fondu. */
  async loadFaintStars(base: string, pixelRatio: number): Promise<void> {
    if (this.faint) return
    const buf = await (await fetchOk(base + FAINT_STARS)).arrayBuffer()
    if (this.faint) return
    this.faint = this.points(decodeFaintStars(buf), pixelRatio, 0)
  }

  private points({ pos, mag, temp }: StarArrays, pixelRatio: number, brightness: number): Points<BufferGeometry, ShaderMaterial> {
    const geo = new BufferGeometry()
    geo.setAttribute('position', new Float32BufferAttribute(pos, 3))
    geo.setAttribute('aMag', new Float32BufferAttribute(mag, 1))
    geo.setAttribute('aTemp', new Float32BufferAttribute(temp, 1))
    const mat = new ShaderMaterial({
      vertexShader: STARS_VERT,
      fragmentShader: STARS_FRAG,
      uniforms: { uPixelRatio: { value: pixelRatio }, uBrightness: { value: brightness }, uFov: { value: 0.8 } },
      depthWrite: false,
      transparent: true,
      blending: 2, // additif
    })
    const points = new Points(geo, mat)
    points.frustumCulled = false
    points.renderOrder = -999
    this.group.add(points)
    return points
  }

  /** Luminosité relative de la Voie lactée (1 = réglage de référence). */
  setMilkyWay(level: number): void {
    if (this.milkyway) {
      this.milkyway.material.uniforms.uBrightness.value = this.sky.gain * level
      this.milkyway.visible = level > 0.001
    }
  }

  update(fovRad: number, pixelRatio: number, dt: number): void {
    for (const p of [this.stars, this.faint]) {
      if (!p) continue
      p.material.uniforms.uFov.value = fovRad
      p.material.uniforms.uPixelRatio.value = pixelRatio
    }
    if (this.faint) {
      const u = this.faint.material.uniforms.uBrightness
      u.value = Math.min(1, u.value + dt / FAINT_FADE_S)
    }
  }
}
