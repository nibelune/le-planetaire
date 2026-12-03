import { Group, Matrix4, Quaternion, Vector3, type Mesh, type PlaneGeometry, type ShaderMaterial, type Vector2 } from 'three'
import { J2000 } from '../astro/constants'
import type { SpacecraftTracks } from '../astro/spacecraft'
import type { ScaleModel } from '../engine/ScaleModel'
import { FatLine, LINE_MODE } from './FatLine'
import { createMarker } from './marker'
import { buildCraftModel, type CraftModel } from './spacecraftModels'

const _v = new Vector3()
const _axis = new Vector3()
const _side = new Vector3()
const _fwd = new Vector3()
const _sun = new Vector3()
const _m = new Matrix4()
const _q = new Quaternion()
const _spinQ = new Quaternion()
const _qi = new Quaternion()
const UP = new Vector3(0, 1, 0)
const ECL_NORTH = new Vector3(0, 1, 0)

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** Sonde : marqueur lumineux + trajectoire héliocentrique (+ trajectoire locale en phase orbitale). */
export class SpacecraftView {
  readonly group = new Group()
  readonly marker: Mesh<PlaneGeometry, ShaderMaterial>
  readonly path: FatLine
  readonly localPath: FatLine
  private builtVersion = -1
  private localKey = ''
  /** le dernier calcul (clé localKey) a produit un tracé */
  private localOk = false
  localPlanet: string | null = null
  /** mise en évidence de la trajectoire (survol, sélection, focus), animée de 0 à 1 */
  glow = 0
  /** modèle 3D (dimensions réelles, en mètres) */
  readonly model: CraftModel | null
  private spinAngle = 0
  private lastJd = NaN
  private lastTime = NaN

  constructor(
    readonly id: string,
    color: string,
    resolution: Vector2,
  ) {
    this.marker = createMarker(color, resolution, { gain: 1.6, minPx: 5, intensity: 1.2 })
    this.path = new FatLine({ color, width: 1.3, opacity: 0.85, mode: LINE_MODE.track, trail: 1500, minAlpha: 0.12 })
    this.localPath = new FatLine({ color, width: 1.1, opacity: 0.7, mode: LINE_MODE.track, trail: 50, minAlpha: 0.1 })
    this.group.add(this.marker)
    this.model = buildCraftModel(id)
    if (this.model) {
      this.model.root.visible = false
      this.group.add(this.model.root)
    }
  }

  /**
   * Modèle 3D : échelle réelle (mètres → u, avec le facteur X des systèmes planétaires),
   * attitude (antenne vers la Terre, ou bouclier vers le Soleil), rotation propre, ailes solaires
   * face au Soleil, et fondu avec le marqueur lumineux selon la taille apparente.
   */
  updateModel(opts: {
    helio: Vector3
    earthHelio: Vector3
    scaleX: number
    screenRadius: number
    /** fondu des calques (0 → 1) */
    opacity: number
    jd: number
    time: number
  }): void {
    const model = this.model
    const sr = opts.screenRadius
    // de loin, point lumineux ; de près, le modèle
    this.marker.material.uniforms.uIntensity.value = 1.2 * (1 - smooth(5, 16, sr)) * opts.opacity
    this.marker.visible = sr < 16
    if (!model) return
    // matériaux partagés entre sondes : le modèle (visible seulement de très près) disparaît à mi-fondu
    const show = opts.opacity > 0.5 && sr > 1.2
    model.root.visible = show
    model.root.scale.setScalar(opts.scaleX * 1e-9)
    // l'attitude est calculée même hors de vue : elle sert au cadrage d'arrivée des vols

    // attitude : +Y vers la Terre (ou vers le Soleil pour Parker), ailes parallèles à l'écliptique
    _sun.copy(opts.helio).negate().normalize()
    if (model.pointing === 'sun') _axis.copy(_sun)
    else _axis.subVectors(opts.earthHelio, opts.helio).normalize()
    _side.crossVectors(_axis, ECL_NORTH)
    if (_side.lengthSq() < 1e-6) _side.set(1, 0, 0)
    _side.normalize()
    _fwd.crossVectors(_side, _axis).normalize()
    _m.makeBasis(_side, _axis, _fwd)
    _q.setFromRotationMatrix(_m)

    // rotation propre (vitesse visuelle bornée aux grandes accélérations du temps)
    if (model.spin && isFinite(this.lastJd)) {
      const dSim = (opts.jd - this.lastJd) * 86400
      const dReal = Math.max(0, opts.time - this.lastTime)
      const step = model.spin * dSim
      this.spinAngle += Math.sign(step) * Math.min(Math.abs(step), 1.5 * dReal)
    }
    this.lastJd = opts.jd
    this.lastTime = opts.time
    _spinQ.setFromAxisAngle(UP, this.spinAngle)
    model.root.quaternion.copy(_q).multiply(_spinQ)

    // ailes orientables : la face des cellules (+Y local) tournée vers le Soleil — Rx(θ)·Y = (0, cos θ, sin θ)
    if (model.wings.length) {
      const sunLocal = _v.copy(_sun).applyQuaternion(_qi.copy(_q).invert())
      const theta = Math.atan2(sunLocal.z, sunLocal.y)
      for (const w of model.wings) w.rotation.x = theta
    }
    for (const u of model.until) u.obj.visible = opts.jd < u.jd
  }

  /** (Re)construit la trajectoire héliocentrique compressée si l'échelle a changé. */
  rebuild(tracks: SpacecraftTracks, scale: ScaleModel): void {
    if (this.builtVersion === scale.version) return
    this.builtVersion = scale.version
    const s = tracks.samples(this.id, -Infinity, Infinity, 5000)
    if (!s) return
    const n = s.jd.length
    // exclure les longues phases orbitales autour d'une planète (affichées localement)
    const keep = new Uint8Array(n).fill(1)
    let runStart = -1
    for (let i = 0; i <= n; i++) {
      const bound = i < n && s.planet[i] > 0
      if (bound && runStart < 0) runStart = i
      if (!bound && runStart >= 0) {
        if (s.jd[i - 1] - s.jd[runStart] > 40) for (let k = runStart + 1; k < i - 1; k++) keep[k] = 0
        runStart = -1
      }
    }
    const pos = new Float32Array(n * 3)
    const par = new Float32Array(n)
    let m = 0
    for (let i = 0; i < n; i++) {
      if (!keep[i]) continue
      _v.set(s.pos[i * 3], s.pos[i * 3 + 1], s.pos[i * 3 + 2])
      scale.mapHelio(_v, _v)
      pos[m * 3] = _v.x
      pos[m * 3 + 1] = _v.y
      pos[m * 3 + 2] = _v.z
      par[m] = s.jd[i] - J2000
      m++
    }
    this.path.setPoints(pos, par, false, m)
  }

  /** Trajectoire locale autour d'une planète (orbites de Juno, Cassini, Galileo…). */
  updateLocal(tracks: SpacecraftTracks, scale: ScaleModel, planet: string | null, jd: number): void {
    this.localPlanet = planet
    if (!planet) {
      this.localPath.visible = false
      return
    }
    // tracé recalculé tous les 4 jours ; sans échantillons autour de la planète, l'ancien tracé reste masqué
    const key = `${planet}:${Math.floor(jd / 4)}:${scale.version}`
    if (key !== this.localKey) {
      this.localKey = key
      this.localOk = this.buildLocal(tracks, scale, planet, jd)
    }
    this.localPath.visible = this.localOk
  }

  /** Échantillons de la sonde autour de `planet` sur [jd − 160, jd + 40] ; false s'il n'y en a pas. */
  private buildLocal(tracks: SpacecraftTracks, scale: ScaleModel, planet: string, jd: number): boolean {
    const b = tracks.boundSamples(this.id, planet, jd - 160, jd + 40)
    if (!b) return false
    const n = b.jd.length
    const pos = new Float32Array(n * 3)
    const par = new Float32Array(n)
    for (let i = 0; i < n; i++) {
      _v.set(b.rel[i * 3], b.rel[i * 3 + 1], b.rel[i * 3 + 2])
      scale.mapLocal(planet, _v, _v)
      pos[i * 3] = _v.x
      pos[i * 3 + 1] = _v.y
      pos[i * 3 + 2] = _v.z
      par[i] = b.jd[i] - J2000
    }
    this.localPath.setPoints(pos, par, false, n)
    return true
  }

  setHead(jd: number): void {
    this.path.uniforms.uHead.value = jd - J2000
    this.localPath.uniforms.uHead.value = jd - J2000
  }
}
