import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, Group, Points, ShaderMaterial, Vector3 } from 'three'
import { EARTH_EQ_RADIUS_KM, EARTH_J2, OBLIQUITY } from '../astro/constants'
import { FLEET_BY_ID } from '../data/fleets'
import { fetchOk } from '../data/load'
import { FatLine, LINE_MODE } from './FatLine'

const MAX_FLEETS = 16

const VERT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
attribute float aLit;
attribute float aFleet;
uniform vec3 uColors[${MAX_FLEETS}];
uniform float uFleetW[${MAX_FLEETS}];
uniform float uSize;
uniform float uPixelRatio;
varying vec3 vColor;
varying float vLit;
void main() {
  int f = int(aFleet + 0.5);
  vColor = uColors[f];
  vLit = aLit * uFleetW[f];
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  // satellites non encore lancés ou flotte masquée : rejetés hors du volume visible
  if (vLit <= 0.001) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  gl_PointSize = uSize * uPixelRatio * mix(0.8, 1.0, aLit);
  #include <logdepthbuf_vertex>
}
`

const FRAG = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
uniform float uOpacity;
varying vec3 vColor;
varying float vLit;
void main() {
  #include <logdepthbuf_fragment>
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float d = dot(p, p);
  if (d > 1.0) discard;
  float g = exp(-d * 3.2);
  gl_FragColor = vec4(vColor * g * vLit * uOpacity, 1.0);
}
`

const cosE = Math.cos(OBLIQUITY)
const sinE = Math.sin(OBLIQUITY)
/** durée des fondus d'une flotte (s) */
const FLEET_FADE_S = 0.6
/** orbites tracées pour les petites flottes tant que le nombre de satellites affichés reste modeste */
const ORBITS_MAX_SHOWN = 400
const ORBIT_SEG = 72

const smooth = (t: number) => t * t * (3 - 2 * t)

interface SwarmMeta {
  refEpoch: number
  count: number
  stride: number
  counts: number[]
  fleets: { id: string; count: number }[]
}

/**
 * Nuage de tous les satellites actifs (éléments GP de CelesTrak), répartis en flottes (Starlink, GPS…) :
 * propagation képlérienne en double précision avec dérives séculaires J2, recalculée à chaque image tant
 * que le nuage est visible (flottes masquées exclues). Les satellites dans l'ombre de la Terre s'assombrissent ;
 * ceux qui n'étaient pas encore lancés sont masqués. Les orbites des petites flottes (navigation, Iridium…)
 * se dessinent lorsque peu de satellites sont affichés.
 */
export class SatelliteSwarm {
  /** groupe à l'échelle du système terrestre (km), centré sur la Terre */
  readonly group = new Group()
  readonly points: Points<BufferGeometry, ShaderMaterial>
  readonly count: number
  readonly refEpoch: number
  readonly fleets: { id: string; count: number }[]
  private a: Float64Array
  private e: Float64Array
  private cosI: Float64Array
  private sinI: Float64Array
  private node0: Float64Array
  private w0: Float64Array
  private M0: Float64Array
  private n: Float64Array
  private nodeDot: Float64Array
  private wDot: Float64Array
  private epoch: Float64Array
  private launch: Float64Array
  private fleet: Uint8Array
  private members: number[][]
  private pos: Float32Array
  private lit: Float32Array
  private lastJd = NaN
  private lastTime = NaN
  /** affichage demandé et fondu courant (0 → 1) de chaque flotte */
  private fleetTarget: Float32Array
  private fleetW: Float32Array
  /** fondu des orbites de chaque flotte : ne monte que si la flotte reste affichée parmi peu de satellites */
  private orbitW = new Float32Array(MAX_FLEETS)
  private orbitLines = new Map<number, { line: FatLine; jd: number }>()

  static async load(baseUrl: string): Promise<SatelliteSwarm> {
    const [meta, buf] = await Promise.all([
      fetchOk(baseUrl + 'data/satellites.json').then((r) => r.json() as Promise<SwarmMeta>),
      fetchOk(baseUrl + 'data/satellites.bin').then((r) => r.arrayBuffer()),
    ])
    if (buf.byteLength !== meta.count * meta.stride * 4) throw new Error('satellites.bin : taille incohérente avec satellites.json')
    return new SatelliteSwarm(meta, new Float32Array(buf))
  }

  constructor(meta: SwarmMeta, data: Float32Array) {
    const N = (this.count = meta.count)
    this.refEpoch = meta.refEpoch
    this.fleets = meta.fleets.slice(0, MAX_FLEETS)
    const F = this.fleets.length
    const S = meta.stride
    const f = () => new Float64Array(N)
    this.a = f()
    this.e = f()
    this.cosI = f()
    this.sinI = f()
    this.node0 = f()
    this.w0 = f()
    this.M0 = f()
    this.n = f()
    this.nodeDot = f()
    this.wDot = f()
    this.epoch = f()
    this.launch = f()
    this.fleet = new Uint8Array(N)
    this.members = this.fleets.map(() => [])
    const fleetAttr = new Float32Array(N)
    for (let k = 0; k < N; k++) {
      const o = k * S
      const a = data[o]
      const e = data[o + 1]
      const i = data[o + 2]
      const n = data[o + 6]
      this.a[k] = a
      this.e[k] = e
      this.cosI[k] = Math.cos(i)
      this.sinI[k] = Math.sin(i)
      this.node0[k] = data[o + 3]
      this.w0[k] = data[o + 4]
      this.M0[k] = data[o + 5]
      this.n[k] = n
      this.epoch[k] = meta.refEpoch + data[o + 7]
      this.launch[k] = meta.refEpoch + data[o + 8]
      // indice de flotte (données antérieures aux flottes : tout dans la dernière, « autres »)
      const fl = S > 10 ? Math.min(F - 1, Math.max(0, Math.round(data[o + 10]))) : F - 1
      this.fleet[k] = fl
      fleetAttr[k] = fl
      this.members[fl].push(k)
      // dérives séculaires dues à l'aplatissement terrestre (rad/j)
      const p = a * (1 - e * e)
      const kk = n * EARTH_J2 * (EARTH_EQ_RADIUS_KM / p) ** 2
      const c = Math.cos(i)
      this.nodeDot[k] = -1.5 * kk * c
      this.wDot[k] = 0.75 * kk * (5 * c * c - 1)
    }
    this.fleetTarget = new Float32Array(MAX_FLEETS).fill(1)
    this.fleetW = new Float32Array(MAX_FLEETS).fill(1)
    this.pos = new Float32Array(N * 3)
    this.lit = new Float32Array(N)
    const geo = new BufferGeometry()
    geo.setAttribute('position', new BufferAttribute(this.pos, 3))
    geo.setAttribute('aLit', new BufferAttribute(this.lit, 1))
    geo.setAttribute('aFleet', new BufferAttribute(fleetAttr, 1))
    const colors = Array.from({ length: MAX_FLEETS }, (_, i) => new Color(FLEET_BY_ID.get(this.fleets[i]?.id ?? '')?.color ?? '#8792a8'))
    const mat = new ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: {
        uColors: { value: colors },
        uFleetW: { value: Array.from(this.fleetW) },
        uSize: { value: 2.2 },
        uPixelRatio: { value: 1 },
        uOpacity: { value: 1 },
      },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    })
    this.points = new Points(geo, mat)
    this.points.frustumCulled = false
    this.points.renderOrder = 4
    this.group.add(this.points)
  }

  /** Flottes affichées (absent = affichée). */
  setFleets(on: Record<string, boolean>): void {
    this.fleets.forEach((f, i) => (this.fleetTarget[i] = on[f.id] === false ? 0 : 1))
  }

  /**
   * jd : date (TT) ; sun : direction du Soleil vue de la Terre (unitaire, scène) ;
   * opacity : 0 → caché (calcul suspendu) ; time : horloge réelle (s), pour les fondus ;
   * orbits : poids du calque des orbites.
   */
  update(jd: number, sun: Vector3, opacity: number, pixelRatio: number, time: number, orbits: number): void {
    const dt = Number.isFinite(this.lastTime) ? Math.min(0.1, Math.max(0, time - this.lastTime)) : 0
    this.lastTime = time
    const u = this.points.material.uniforms
    // fondus par flotte ; une flotte qui réapparaît doit être recalculée même si le temps est en pause
    const step = dt / FLEET_FADE_S
    for (let i = 0; i < this.fleets.length; i++) {
      const t = this.fleetTarget[i]
      const w = this.fleetW[i]
      if (w === t) continue
      if (w === 0) this.lastJd = NaN
      this.fleetW[i] = t > w ? Math.min(1, w + step) : Math.max(0, w - step)
      u.uFleetW.value[i] = smooth(this.fleetW[i])
    }
    // au-delà de quelques années, les éléments orbitaux n'ont plus de sens : le nuage s'efface
    const age = (jd - this.refEpoch) / 365.25
    const fade = opacity * (1 - Math.min(1, Math.max(0, (age - 4) / 1)))
    this.group.visible = fade > 0.003
    if (!this.group.visible) return
    u.uOpacity.value = fade
    u.uPixelRatio.value = pixelRatio
    this.updateOrbits(jd, fade * orbits, step, pixelRatio)
    if (jd === this.lastJd) return
    this.lastJd = jd
    const { pos, lit } = this
    const sx = sun.x
    const sy = sun.y
    const sz = sun.z
    const R2 = EARTH_EQ_RADIUS_KM * EARTH_EQ_RADIUS_KM
    const p = [0, 0, 0]
    for (let k = 0; k < this.count; k++) {
      if (jd < this.launch[k] || this.fleetW[this.fleet[k]] <= 0) {
        lit[k] = 0
        continue
      }
      const dt = jd - this.epoch[k]
      const e = this.e[k]
      // anomalie moyenne réduite en double précision, puis Kepler (Newton)
      let M = (this.M0[k] + this.n[k] * dt) % (2 * Math.PI)
      if (M > Math.PI) M -= 2 * Math.PI
      else if (M < -Math.PI) M += 2 * Math.PI
      let E = e < 0.8 ? M : Math.PI * Math.sign(M || 1)
      for (let it = 0; it < 8; it++) {
        const d = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E))
        E -= d
        if (Math.abs(d) < 1e-9) break
      }
      this.orbitPoint(k, E, dt, p)
      const [X, Y, Z] = p
      pos[k * 3] = X
      pos[k * 3 + 1] = Y
      pos[k * 3 + 2] = Z
      // ombre cylindrique de la Terre
      const s = X * sx + Y * sy + Z * sz
      const shadow = s < 0 && X * X + Y * Y + Z * Z - s * s < R2
      lit[k] = shadow ? 0.16 : 1
    }
    this.points.geometry.getAttribute('position').needsUpdate = true
    this.points.geometry.getAttribute('aLit').needsUpdate = true
  }

  /** Position (km, axes scène) du satellite k pour l'anomalie excentrique E, dt jours après l'époque. */
  private orbitPoint(k: number, E: number, dt: number, out: number[]): void {
    const e = this.e[k]
    const a = this.a[k]
    const xp = a * (Math.cos(E) - e)
    const yp = a * Math.sqrt(1 - e * e) * Math.sin(E)
    const node = this.node0[k] + this.nodeDot[k] * dt
    const w = this.w0[k] + this.wDot[k] * dt
    const cw = Math.cos(w)
    const sw = Math.sin(w)
    const cn = Math.cos(node)
    const sn = Math.sin(node)
    // plan orbital → équateur J2000
    const x1 = cw * xp - sw * yp
    const y1 = sw * xp + cw * yp
    const y2 = this.cosI[k] * y1
    const z2 = this.sinI[k] * y1
    const qx = cn * x1 - sn * y2
    const qy = sn * x1 + cn * y2
    const qz = z2
    // équateur → écliptique → scène (Y = pôle nord de l'écliptique)
    out[0] = qx
    out[1] = -sinE * qy + cosE * qz
    out[2] = -(cosE * qy + sinE * qz)
  }

  /** Orbites des petites flottes affichées, quand le nombre de satellites visibles reste modeste. */
  private updateOrbits(jd: number, opacity: number, step: number, pixelRatio: number): void {
    let shown = 0
    this.fleets.forEach((f, i) => (shown += this.fleetTarget[i] * f.count))
    const few = shown <= ORBITS_MAX_SHOWN
    for (let i = 0; i < this.fleets.length; i++) {
      const def = FLEET_BY_ID.get(this.fleets[i].id)
      // cible propre à chaque flotte : une flotte en train de disparaître (« tout masquer ») ou de
      // réapparaître parmi beaucoup d'autres (« tout afficher ») ne fait jamais surgir ses orbites
      const target = few && def?.small && this.fleetTarget[i] > 0 ? 1 : 0
      const ow = this.orbitW[i]
      this.orbitW[i] = target > ow ? Math.min(1, ow + step) : Math.max(0, ow - step)
      const w = smooth(this.orbitW[i]) * opacity
      let entry = this.orbitLines.get(i)
      if (!def?.small || w <= 0.003) {
        if (entry) entry.line.visible = false
        continue
      }
      if (!entry) {
        entry = { line: new FatLine({ color: def.color, width: 1, opacity: 0.3, mode: LINE_MODE.plain }), jd: NaN }
        entry.line.frustumCulled = false
        this.orbitLines.set(i, entry)
        this.group.add(entry.line)
      }
      // les plans précessent (jusqu'à quelques degrés par jour en orbite basse)
      if (!(Math.abs(jd - entry.jd) < 0.25)) this.buildOrbits(i, jd, entry)
      entry.line.visible = true
      entry.line.uniforms.uOpacity.value = 0.32 * w
      entry.line.uniforms.uWidth.value = 0.9 * pixelRatio
    }
  }

  private buildOrbits(fleet: number, jd: number, entry: { line: FatLine; jd: number }): void {
    entry.jd = jd
    const ks = this.members[fleet].filter((k) => jd >= this.launch[k])
    const start = new Float32Array(ks.length * ORBIT_SEG * 3)
    const end = new Float32Array(ks.length * ORBIT_SEG * 3)
    const p = [0, 0, 0]
    const q = [0, 0, 0]
    let c = 0
    for (const k of ks) {
      const dt = jd - this.epoch[k]
      this.orbitPoint(k, 0, dt, q)
      for (let s = 1; s <= ORBIT_SEG; s++) {
        p[0] = q[0]
        p[1] = q[1]
        p[2] = q[2]
        this.orbitPoint(k, (s / ORBIT_SEG) * 2 * Math.PI, dt, q)
        start.set(p, c * 3)
        end.set(q, c * 3)
        c++
      }
    }
    entry.line.setSegments(start, end, c)
  }

  dispose(): void {
    this.points.geometry.dispose()
    this.points.material.dispose()
    for (const { line } of this.orbitLines.values()) line.dispose()
  }
}
