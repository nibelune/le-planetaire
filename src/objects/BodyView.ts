import {
  AdditiveBlending,
  BackSide,
  BufferGeometry,
  Color,
  DoubleSide,
  Group,
  Mesh,
  RingGeometry,
  ShaderMaterial,
  SphereGeometry,
  Texture,
  Vector3,
  Vector4,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { BodyDef, ProceduralPreset } from '../data/types'
import { ringTexture, type TextureStore } from '../engine/textures'
import { ATMO_FRAG, ATMO_VERT } from '../shaders/atmosphere'
import { BODY_FRAG, BODY_VERT, CLOUDS_FRAG } from '../shaders/body'
import { RINGS_FRAG, RINGS_VERT } from '../shaders/rings'

const PROC_INDEX: Record<ProceduralPreset, number> = {
  rock: 0,
  'rock-dark': 1,
  'rock-red': 2,
  ice: 3,
  'ice-dirty': 4,
  sponge: 5,
  nucleus: 6,
}
const MODEL_INDEX = { rock: 0, gas: 1, ice: 2, cloud: 3 } as const

/**
 * Graine du bruit procédural, ramenée sous 1009 : les numéros JPL des petites lunes (jusqu'à 85 052) décaleraient les
 * coordonnées du bruit au point d'épuiser la précision des flottants 32 bits (relief en escalier, motifs répétés).
 */
function shaderSeed(seed: number): number {
  return seed > 1009 ? seed % 1009 : seed
}

/**
 * Allongement d'une petite lune (facteurs des trois axes, tous ≤ 1 : elle garde à peu près sa taille nominale), tiré
 * de sa graine : le même de loin (rendu en série) et de près (globe détaillé).
 */
export function minorStretch(seed: number): [number, number, number] {
  const rnd = mulberry(seed * 104729 + 7)
  return [1, 0.62 + 0.3 * rnd(), 0.72 + 0.25 * rnd()]
}
const _north = new Vector3()

/** cartes complémentaires de la Terre */
const EARTH_MAPS = ['earth_night', 'earth_clouds', 'earth_specular', 'earth_normal']

let sphereGeo: SphereGeometry | null = null
const sphere = () => (sphereGeo ??= new SphereGeometry(1, 128, 64))
let lowSphereGeo: SphereGeometry | null = null
const lowSphere = () => (lowSphereGeo ??= new SphereGeometry(1, 64, 32))

/** Pseudo-aléatoire déterministe. */
export function mulberry(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Sphère déformée en « patate » (bosses basse fréquence + cratères en creux), UV conservés. */
export function potatoGeometry(seed: number, segments = 72, amp = 0.16): BufferGeometry {
  const g = new SphereGeometry(1, segments, Math.round(segments / 2))
  const rnd = mulberry(seed * 7919 + 13)
  const lobes = Array.from({ length: 7 }, () => {
    const v = new Vector3(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1).normalize()
    return { v, w: (rnd() * 2 - 1) * amp, k: 1.5 + rnd() * 3 }
  })
  const craters = Array.from({ length: 10 }, () => ({
    v: new Vector3(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1).normalize(),
    r: 0.18 + rnd() * 0.35,
    d: 0.04 + rnd() * 0.08,
  }))
  const pos = g.getAttribute('position')
  const p = new Vector3()
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i).normalize()
    let r = 1
    for (const l of lobes) r += l.w * Math.pow(Math.max(0, p.dot(l.v)), l.k)
    for (const c of craters) {
      const d = Math.acos(Math.min(1, p.dot(c.v))) / c.r
      if (d < 1.2) r -= c.d * (d < 1 ? 1 - d * d : 0) - (d > 0.85 && d < 1.2 ? c.d * 0.25 * (1 - Math.abs(d - 1) / 0.2) : 0)
    }
    pos.setXYZ(i, p.x * r, p.y * r, p.z * r)
  }
  g.computeVertexNormals()
  weldNormals(g)
  return g
}

/**
 * Moyenne des normales des sommets confondus : la sphère de départ double ceux du méridien d'origine (coordonnées de
 * texture 0 et 1) et des pôles ; une fois la forme déformée, leurs normales calculées d'un seul côté laissaient une
 * couture d'ombrage.
 */
function weldNormals(g: BufferGeometry): void {
  const pos = g.getAttribute('position')
  const nor = g.getAttribute('normal')
  const groups = new Map<string, number[]>()
  // arrondi entier et non toFixed : sur le méridien d'origine, z vaut 0 d'un côté et -1e-16 de l'autre (« -0.00000 »),
  // alors que Math.round ramène -0 à « 0 »
  const q = (v: number) => Math.round(v * 1e5)
  for (let i = 0; i < pos.count; i++) {
    const key = `${q(pos.getX(i))},${q(pos.getY(i))},${q(pos.getZ(i))}`
    const list = groups.get(key)
    if (list) list.push(i)
    else groups.set(key, [i])
  }
  const n = new Vector3()
  const t = new Vector3()
  for (const list of groups.values()) {
    if (list.length < 2) continue
    n.set(0, 0, 0)
    for (const i of list) n.add(t.fromBufferAttribute(nor, i))
    n.normalize()
    for (const i of list) nor.setXYZ(i, n.x, n.y, n.z)
  }
  nor.needsUpdate = true
}

/** Petite lune vue de près : une patate propre à chacune (graine = son numéro JPL), allongée comme les petits corps. */
function minorGeometry(seed: number, R: number): BufferGeometry {
  const g = potatoGeometry(seed, 80, R < 30 ? 0.22 : 0.14)
  g.scale(...minorStretch(seed))
  return g
}

/** Rayon englobant d'une forme (unités du rayon moyen), étirement du maillage (sx, sy, sz) compris. */
function boundingFactor(g: BufferGeometry, sx: number, sy: number, sz: number): number {
  const p = g.getAttribute('position')
  let m = 0
  for (let i = 0; i < p.count; i++) m = Math.max(m, Math.hypot(p.getX(i) * sx, p.getY(i) * sy, p.getZ(i) * sz))
  return m
}

/**
 * Binaire de contact (Arrokoth) : deux lobes aplatis soudés par un col étroit. Leurs demi-axes sont ceux mesurés par
 * New Horizons — Wenu 21 × 7 × 20 km, Weeyo 15 × 10 × 15 km (x le long des lobes, y le pôle) — rapportés à ceux de
 * l'ensemble (18 × 5 × 10 km). La boîte englobante est ensuite ramenée à [-1, 1] sur chaque axe : étiré par les
 * demi-axes déclarés du corps, le maillage en a exactement les dimensions (aplatissement compris, compté une fois).
 */
function contactBinaryGeometry(seed: number): BufferGeometry {
  const wenu = potatoGeometry(seed, 128, 0.06)
  wenu.scale(10.5 / 18, 3.5 / 5, 10 / 10)
  wenu.translate(-0.36, 0, 0)
  const weeyo = potatoGeometry(seed + 1, 128, 0.06)
  weeyo.scale(7.5 / 18, 5 / 5, 7.5 / 10)
  weeyo.translate(0.52, 0, 0)
  // maillages indexés : chaque lobe garde ses normales lissées (et soudées), transformées avec lui
  const m = mergeGeometries([wenu, weeyo])!
  m.computeBoundingBox()
  const box = m.boundingBox!
  const c = box.getCenter(new Vector3())
  const size = box.getSize(new Vector3())
  m.translate(-c.x, -c.y, -c.z)
  m.scale(2 / size.x, 2 / size.y, 2 / size.z)
  return m
}

export interface BodyShading {
  sunPos: Vector3
  sunAngR: number
  light: number
  occluders: Vector4[]
  occCount: number
}

/** Vue 3D d'un corps majeur (planète, planète naine, satellite majeur, astéroïde notable). */
export class BodyView {
  readonly group = new Group()
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>
  readonly material: ShaderMaterial
  atmosphere?: Mesh<BufferGeometry, ShaderMaterial>
  clouds?: Mesh<BufferGeometry, ShaderMaterial>
  rings?: Mesh<BufferGeometry, ShaderMaterial>
  ringTex?: Texture
  /**
   * rayon équatorial / rayon moyen, et pour les formes irrégulières rayon englobant / rayon moyen (bosses comprises :
   * distance minimale de la caméra, taille des ombres portées)
   */
  readonly eqFactor: number
  private mapId?: string
  private readonly bumpBase: number
  private unsub?: () => void
  private ringMapId?: string
  private loRequested = false
  private opacity = 1
  private coverage?: Texture
  private disposed = false

  constructor(
    readonly def: BodyDef,
    private store: TextureStore,
  ) {
    const R = def.radiusKm
    const radii = def.radii ?? [R, R, R]
    const shape = def.surface.shape ?? 'sphere'
    const geo =
      shape === 'potato'
        ? def.kind === 'moon' && !def.major
          ? minorGeometry(def.surface.seed ?? 1, R)
          : potatoGeometry(def.surface.seed ?? 1, 80, R < 30 ? 0.22 : 0.12)
        : shape === 'contact-binary'
          ? contactBinaryGeometry(def.surface.seed ?? 1)
          : def.major && (def.kind === 'planet' || def.kind === 'dwarf' || R > 400)
            ? sphere()
            : lowSphere()
    this.eqFactor = shape === 'sphere' ? Math.max(radii[0], radii[2]) / R : boundingFactor(geo, radii[0] / R, radii[1] / R, radii[2] / R)

    const isEarth = def.id === 'earth'
    const map = def.surface.map ? store.get(def.surface.map) : null
    this.mapId = map ? def.surface.map : undefined
    this.bumpBase = def.surface.bump ?? (map ? 0 : 0.8)
    const tint = def.surface.tint ?? [1, 1, 1]
    this.material = new ShaderMaterial({
      vertexShader: BODY_VERT,
      fragmentShader: BODY_FRAG,
      defines: isEarth ? { EARTH: '' } : {},
      uniforms: {
        uMap: { value: map },
        uHasMap: { value: map ? 1 : 0 },
        uCoverage: { value: null },
        uHasCoverage: { value: 0 },
        uUnknownTone: { value: new Vector3(...(def.surface.coverage?.tone ?? [0.3, 0.3, 0.3])) },
        uLonOffset: { value: def.surface.lonOffset ?? 0 },
        uSunPos: { value: new Vector3() },
        uSunAngR: { value: 0.005 },
        uLight: { value: 1 },
        uOcc: { value: [new Vector4(), new Vector4(), new Vector4(), new Vector4()] },
        uOccCount: { value: 0 },
        uModel: { value: MODEL_INDEX[def.surface.model] },
        uBump: { value: 0 },
        uTint: { value: new Color(...tint) },
        uProc: { value: PROC_INDEX[def.surface.procedural ?? 'rock'] },
        uSolid: { value: shape === 'sphere' ? 0 : 1 },
        uSeed: { value: shaderSeed(def.surface.seed ?? 1) },
        uHaze: { value: new Color(...(def.atmosphere?.haze ?? [1, 1, 1])) },
        uHazeStrength: { value: def.atmosphere?.hazeStrength ?? 0 },
        uRadiusWorld: { value: 1 },
        uRingShadow: { value: 0 },
        uRingCenter: { value: new Vector3() },
        uRingNormal: { value: new Vector3(0, 1, 0) },
        uRingInner: { value: 1 },
        uRingOuter: { value: 2 },
        uRingMap: { value: null },
        uHighlight: { value: 0 },
        uAlpha: { value: 1 },
        ...(isEarth
          ? {
              uNight: { value: store.get('earth_night') },
              uClouds: { value: store.get('earth_clouds') },
              uSpec: { value: store.get('earth_specular') },
              uNormalMap: { value: store.get('earth_normal') },
              uHasNormal: { value: store.has('earth_normal') ? 1 : 0 },
              uCloudShift: { value: 0 },
            }
          : {}),
      },
    })
    this.mesh = new Mesh(geo, this.material)
    this.mesh.scale.set(radii[0] / R, radii[1] / R, radii[2] / R)
    this.group.add(this.mesh)

    if (isEarth && store.has('earth_clouds')) {
      const cm = new ShaderMaterial({
        vertexShader: BODY_VERT,
        fragmentShader: CLOUDS_FRAG,
        uniforms: {
          uClouds: { value: store.get('earth_clouds') },
          uCloudShift: { value: 0 },
          uAlpha: this.material.uniforms.uAlpha,
          uSunPos: this.material.uniforms.uSunPos,
          uSunAngR: this.material.uniforms.uSunAngR,
          uLight: this.material.uniforms.uLight,
          uOcc: this.material.uniforms.uOcc,
          uOccCount: this.material.uniforms.uOccCount,
        },
        transparent: true,
        depthWrite: false,
      })
      this.clouds = new Mesh(sphere(), cm)
      this.clouds.scale.set((radii[0] / R) * 1.006, (radii[1] / R) * 1.006, (radii[2] / R) * 1.006)
      this.clouds.renderOrder = 1
      this.group.add(this.clouds)
    }

    if (def.atmosphere) {
      const a = def.atmosphere
      const am = new ShaderMaterial({
        vertexShader: ATMO_VERT,
        fragmentShader: ATMO_FRAG,
        uniforms: {
          uCenter: { value: new Vector3() },
          uRadius: { value: 1 },
          uAtmoRadius: { value: 1 + a.thickness },
          uSunPos: this.material.uniforms.uSunPos,
          // β normalisés : épaisseur optique verticale ≈ β × uScaleH
          uBetaR: { value: new Vector3(...a.rayleigh).multiplyScalar(1.4) },
          uBetaM: { value: a.mie * 0.8 },
          uMieG: { value: a.mieG },
          uScaleH: { value: 0.25 },
          uIntensity: { value: a.intensity },
          uLight: this.material.uniforms.uLight,
          uOcc: this.material.uniforms.uOcc,
          uOccCount: this.material.uniforms.uOccCount,
          uSunAngR: this.material.uniforms.uSunAngR,
          uPole: { value: new Vector3(0, 1, 0) },
          uStretch: { value: Math.max(radii[0], radii[2]) / radii[1] },
        },
        side: BackSide,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
      })
      this.atmosphere = new Mesh(lowSphere(), am)
      const f = this.eqFactor * (1 + a.thickness)
      this.atmosphere.scale.set(f, f * (radii[1] / Math.max(radii[0], radii[2])), f)
      this.atmosphere.renderOrder = 2
      this.group.add(this.atmosphere)
    }

    if (def.rings) {
      const r = def.rings
      const rg = new RingGeometry(r.inner / R, r.outer / R, 256, 1)
      this.ringMapId = r.map
      const base = r.map ? store.get(r.map) : null
      this.ringTex = r.map && base ? base : ringTexture(r, null)
      const rm = new ShaderMaterial({
        vertexShader: RINGS_VERT,
        fragmentShader: RINGS_FRAG,
        uniforms: {
          uMap: { value: this.ringTex },
          uInner: { value: r.inner / R },
          uOuter: { value: r.outer / R },
          uSunPos: this.material.uniforms.uSunPos,
          uCenter: { value: new Vector3() },
          uNormal: { value: new Vector3(0, 1, 0) },
          uPlanetRadius: { value: 1 },
          uPlanetFlattening: { value: 1 - radii[1] / Math.max(radii[0], radii[2]) },
          uLight: this.material.uniforms.uLight,
          uBrightness: { value: r.brightness },
          uArcs: { value: r.arcs ? 1 : 0 },
          uArcR0: { value: 0.95 },
          uArcR1: { value: 1.0 },
          uTime: { value: 0 },
          uFade: { value: 1 },
        },
        side: DoubleSide,
        transparent: true,
        depthWrite: false,
      })
      this.rings = new Mesh(rg, rm)
      this.rings.rotation.x = -Math.PI / 2
      this.rings.renderOrder = 3
      this.group.add(this.rings)
      // ombre des anneaux sur la planète
      this.material.uniforms.uRingShadow.value = 1
      this.material.uniforms.uRingMap.value = this.ringTex
      this.material.uniforms.uRingInner.value = r.inner / R
      this.material.uniforms.uRingOuter.value = r.outer / R
    }

    this.unsub = store.onUpgrade((id, tex) => {
      if (id === this.mapId) this.material.uniforms.uMap.value = tex
      if (isEarth && id === 'earth_night') this.material.uniforms.uNight.value = tex
      if (isEarth && id === 'earth_specular') this.material.uniforms.uSpec.value = tex
      if (isEarth && id === 'earth_normal') this.material.uniforms.uNormalMap.value = tex
      if (isEarth && id === 'earth_clouds') {
        this.material.uniforms.uClouds.value = tex
        if (this.clouds) this.clouds.material.uniforms.uClouds.value = tex
      }
      if (id === this.ringMapId && this.rings) {
        this.rings.material.uniforms.uMap.value = tex
        this.material.uniforms.uRingMap.value = tex
      }
    })
  }

  /** Demande les cartes 2k (le corps devient assez grand à l'écran pour dépasser sa vignette). */
  requestLo(): void {
    if (this.loRequested) return
    this.loRequested = true
    if (this.mapId) this.store.request(this.mapId)
    // masque des zones jamais observées : utile seulement de près, avec la carte détaillée
    const cov = this.def.surface.coverage
    if (cov)
      this.store.loadData(cov.mask, (tex) => {
        if (this.disposed) return tex.dispose()
        this.coverage = tex
        this.material.uniforms.uCoverage.value = tex
        this.material.uniforms.uHasCoverage.value = 1
      })
    if (this.def.id === 'earth') for (const id of EARTH_MAPS) this.store.request(id)
    if (this.ringMapId) this.store.request(this.ringMapId)
  }

  /** Demande les textures haute résolution (au focus), précédées des cartes 2k si besoin. */
  requestHi(): void {
    this.requestLo()
    if (this.mapId) this.store.requestHi(this.mapId)
    if (this.def.id === 'earth') {
      this.store.requestHi('earth_night')
      this.store.requestHi('earth_clouds')
    }
    if (this.ringMapId) this.store.requestHi(this.ringMapId)
  }

  /**
   * Fondu (calques, lunes noyées dans le disque de leur planète). Le globe ne passe en rendu
   * transparent que pendant le fondu, pour garder le tri et l'écriture de profondeur des corps opaques.
   */
  setOpacity(a: number): void {
    if (a === this.opacity) return
    this.opacity = a
    const fading = a < 0.999
    if (this.material.transparent !== fading) {
      this.material.transparent = fading
      this.material.needsUpdate = true
    }
    this.material.uniforms.uAlpha.value = fading ? a : 1
  }

  /** Met à jour les uniforms pour l'image courante. `radius` : rayon moyen affiché (u). */
  update(radius: number, shading: BodyShading, time: number, jd: number, screenRadius = 100): void {
    const u = this.material.uniforms
    // relief seulement quand le disque est assez grand à l'écran
    u.uBump.value = this.bumpBase * Math.min(1, Math.max(0, (screenRadius - 6) / 30))
    const atmo = this.def.atmosphere
    if (this.atmosphere && atmo) {
      // liseré résolu sur des dizaines de pixels (vue rapprochée) : éclat atténué
      const px = screenRadius * atmo.thickness
      const resolved = Math.min(1, Math.max(0, (px - 4) / 26))
      this.atmosphere.material.uniforms.uIntensity.value = atmo.intensity * this.opacity * (1 - (atmo.closeDim ?? 0) * resolved * resolved * (3 - 2 * resolved))
    }
    u.uSunPos.value.copy(shading.sunPos)
    u.uSunAngR.value = shading.sunAngR
    u.uLight.value = shading.light
    u.uOccCount.value = shading.occCount
    for (let k = 0; k < shading.occCount; k++) u.uOcc.value[k].copy(shading.occluders[k])
    u.uRadiusWorld.value = radius
    const pos = this.group.position
    const north = _north.set(0, 1, 0).applyQuaternion(this.group.quaternion)
    if (this.rings) {
      const ru = this.rings.material.uniforms
      ru.uCenter.value.copy(pos)
      ru.uNormal.value.copy(north)
      ru.uPlanetRadius.value = radius * this.eqFactor
      // arcs d'Adams : mouvement moyen (820,12°/j) relatif à la rotation de Neptune (536,31°/j)
      ru.uTime.value = (((jd - 2451545) * 283.81 * Math.PI) / 180) % (Math.PI * 2)
      u.uRingCenter.value.copy(pos)
      u.uRingNormal.value.copy(north)
      u.uRingInner.value = (this.def.rings!.inner / this.def.radiusKm) * radius
      u.uRingOuter.value = (this.def.rings!.outer / this.def.radiusKm) * radius
    }
    if (this.atmosphere) {
      const au = this.atmosphere.material.uniforms
      au.uCenter.value.copy(pos)
      au.uRadius.value = radius * this.eqFactor
      au.uAtmoRadius.value = radius * this.eqFactor * (1 + this.def.atmosphere!.thickness)
      au.uPole.value.copy(north)
    }
    if (this.def.id === 'earth') {
      // dérive lente de la couche nuageuse
      const shift = (time * 0.00002) % 1
      u.uCloudShift.value = shift
      if (this.clouds) this.clouds.material.uniforms.uCloudShift.value = shift
    }
  }

  dispose(): void {
    this.disposed = true
    this.unsub?.()
    this.coverage?.dispose()
    this.material.dispose()
    if (this.mesh.geometry !== sphereGeo && this.mesh.geometry !== lowSphereGeo) this.mesh.geometry.dispose()
    this.atmosphere?.material.dispose()
    this.clouds?.material.dispose()
    this.rings?.geometry.dispose()
    this.rings?.material.dispose()
  }
}
