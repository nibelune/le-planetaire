import { BufferGeometry, Float32BufferAttribute, NormalBlending, Points, ShaderMaterial, Vector3 } from 'three'
import { DEG } from '../astro/constants'
import { BELT_FRAG, BELT_VERT } from '../shaders/sky'
import { mulberry } from './BodyView'

// Éléments moyens J2000 de Jupiter et Neptune (Standish) pour caler les résonances
const LAMBDA_J = 34.39644 * DEG
const LAMBDA_N = 304.88003 * DEG
const K_GAUSS = 0.01720209895 // rad/jour pour a = 1 UA
const meanMotion = (a: number) => K_GAUSS / Math.pow(a, 1.5)
const N_J = meanMotion(5.2026)
const N_N = meanMotion(30.07)

interface Particle {
  a: number
  e: number
  i: number
  node: number
  w: number
  M0: number
  n: number
  size: number
  color: [number, number, number]
}

function rayleigh(rnd: () => number, sigma: number): number {
  return sigma * Math.sqrt(-2 * Math.log(1 - rnd() * 0.9999))
}
function gauss(rnd: () => number): number {
  return Math.sqrt(-2 * Math.log(1 - rnd() * 0.9999)) * Math.cos(2 * Math.PI * rnd())
}
const wrap = (x: number) => ((x % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)

/** Construit une particule depuis longitude moyenne λ et longitude du périhélie ϖ. */
function fromLongitudes(a: number, e: number, i: number, node: number, lambda: number, varpi: number, n: number): Omit<Particle, 'size' | 'color'> {
  return { a, e, i, node, w: wrap(varpi - node), M0: wrap(lambda - varpi), n }
}

function mainBelt(rnd: () => number, count: number): Particle[] {
  const gaps = [
    [2.065, 0.02, 0.9],
    [2.502, 0.012, 0.97],
    [2.825, 0.01, 0.9],
    [2.958, 0.008, 0.85],
    [3.279, 0.015, 0.95],
  ]
  const density = (a: number) => {
    let d = Math.exp(-Math.pow((a - 2.72) / 0.42, 2)) + 0.25 * Math.exp(-Math.pow((a - 3.15) / 0.12, 2))
    for (const [c, w, depth] of gaps) d *= 1 - depth * Math.exp(-Math.pow((a - c) / w, 2))
    return d
  }
  const out: Particle[] = []
  while (out.length < count) {
    const a = 2.05 + rnd() * 1.32
    if (rnd() > density(a)) continue
    const e = Math.min(0.32, rayleigh(rnd, 0.085))
    const i = Math.min(30, rayleigh(rnd, 6.5)) * DEG
    const sType = a < 2.6 ? 0.7 : a < 2.9 ? 0.45 : 0.2
    const isS = rnd() < sType
    const shade = 0.75 + rnd() * 0.5
    const color: [number, number, number] = isS ? [0.82 * shade, 0.7 * shade, 0.58 * shade] : [0.55 * shade, 0.52 * shade, 0.5 * shade]
    out.push({
      a, e, i, node: rnd() * 2 * Math.PI, w: rnd() * 2 * Math.PI, M0: rnd() * 2 * Math.PI, n: meanMotion(a),
      size: 0.55 + Math.pow(rnd(), 6) * 1.6, color,
    })
  }
  // Hungarias
  for (let k = 0; k < count * 0.015; k++) {
    const a = 1.78 + rnd() * 0.22
    out.push({
      a, e: rnd() * 0.15, i: (16 + rnd() * 14) * DEG, node: rnd() * 2 * Math.PI, w: rnd() * 2 * Math.PI, M0: rnd() * 2 * Math.PI,
      n: meanMotion(a), size: 0.6, color: [0.85, 0.8, 0.72],
    })
  }
  return out
}

function hildas(rnd: () => number, count: number): Particle[] {
  const out: Particle[] = []
  const n = 1.5 * N_J
  const a = Math.pow(K_GAUSS / n, 2 / 3)
  for (let k = 0; k < count; k++) {
    const lambda = rnd() * 2 * Math.PI
    const phi = gauss(rnd) * 20 * DEG // libration autour de 0
    const varpi = 3 * LAMBDA_J - 2 * lambda - phi
    const e = 0.12 + rnd() * 0.18
    const i = Math.min(20, rayleigh(rnd, 7)) * DEG
    out.push({ ...fromLongitudes(a + gauss(rnd) * 0.02, e, i, rnd() * 2 * Math.PI, lambda, varpi, n), size: 0.7, color: [0.62, 0.66, 0.78] })
  }
  return out
}

function trojans(rnd: () => number, count: number): Particle[] {
  const out: Particle[] = []
  for (let k = 0; k < count; k++) {
    const l4 = rnd() < 0.6
    const lambda = LAMBDA_J + (l4 ? 60 : -60) * DEG + gauss(rnd) * 13 * DEG
    const e = Math.min(0.2, rayleigh(rnd, 0.06))
    const i = Math.min(35, rayleigh(rnd, 11)) * DEG
    out.push({
      ...fromLongitudes(5.2026 + gauss(rnd) * 0.04, e, i, rnd() * 2 * Math.PI, lambda, rnd() * 2 * Math.PI, N_J),
      size: 0.75,
      color: [0.74, 0.6, 0.55],
    })
  }
  return out
}

function kuiper(rnd: () => number, count: number): Particle[] {
  const out: Particle[] = []
  for (let k = 0; k < count; k++) {
    const r = rnd()
    if (r < 0.24) {
      // plutinos (résonance 3:2 avec Neptune, φ librant autour de 180°)
      const n = (2 / 3) * N_N
      const a = Math.pow(K_GAUSS / n, 2 / 3)
      const lambda = rnd() * 2 * Math.PI
      const phi = Math.PI + gauss(rnd) * 45 * DEG
      const varpi = (3 * lambda - 2 * LAMBDA_N - phi) / 1
      out.push({
        ...fromLongitudes(a, 0.1 + rnd() * 0.2, Math.min(35, rayleigh(rnd, 10)) * DEG, rnd() * 2 * Math.PI, lambda, varpi, n),
        size: 0.8,
        color: [0.78, 0.62, 0.52],
      })
    } else if (r < 0.6) {
      // classiques froids
      const a = 42.2 + rnd() * 4.8
      out.push({
        a, e: rnd() * 0.07, i: rayleigh(rnd, 2.2) * DEG, node: rnd() * 2 * Math.PI, w: rnd() * 2 * Math.PI, M0: rnd() * 2 * Math.PI,
        n: meanMotion(a), size: 0.75, color: [0.9, 0.56, 0.42],
      })
    } else if (r < 0.85) {
      // classiques chauds
      const a = 40 + rnd() * 8
      out.push({
        a, e: rnd() * 0.15, i: Math.min(40, rayleigh(rnd, 12)) * DEG, node: rnd() * 2 * Math.PI, w: rnd() * 2 * Math.PI, M0: rnd() * 2 * Math.PI,
        n: meanMotion(a), size: 0.75, color: [0.66, 0.64, 0.64],
      })
    } else {
      // disque épars
      const q = 33 + rnd() * 8
      const a = 50 * Math.pow(4, rnd())
      const e = Math.min(0.85, 1 - q / a)
      out.push({
        a, e, i: Math.min(50, rayleigh(rnd, 16)) * DEG, node: rnd() * 2 * Math.PI, w: rnd() * 2 * Math.PI, M0: rnd() * 2 * Math.PI,
        n: meanMotion(a), size: 0.7, color: [0.6, 0.62, 0.68],
      })
    }
  }
  return out
}

function makePoints(ps: Particle[], opacity: number): Points<BufferGeometry, ShaderMaterial> {
  const n = ps.length
  const o1 = new Float32Array(n * 4)
  const o2 = new Float32Array(n * 4)
  const col = new Float32Array(n * 3)
  const pos = new Float32Array(n * 3)
  ps.forEach((p, k) => {
    o1.set([p.a, p.e, p.i, p.node], k * 4)
    o2.set([p.w, p.M0, p.n, p.size], k * 4)
    col.set(p.color, k * 3)
  })
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3))
  geo.setAttribute('aOrbit', new Float32BufferAttribute(o1, 4))
  geo.setAttribute('aOrbit2', new Float32BufferAttribute(o2, 4))
  geo.setAttribute('aColor', new Float32BufferAttribute(col, 3))
  const mat = new ShaderMaterial({
    vertexShader: BELT_VERT,
    fragmentShader: BELT_FRAG,
    uniforms: {
      uDays: { value: 0 },
      uA: { value: 100 },
      uP: { value: 0.5 },
      uSunOffset: { value: new Vector3() },
      uPixelRatio: { value: 1 },
      uSize: { value: 1.6 },
      uScaleK: { value: 25 },
      uSunCam: { value: new Vector3() },
      uOpacity: { value: opacity },
    },
    transparent: true,
    depthWrite: false,
    blending: NormalBlending,
  })
  const pts = new Points(geo, mat)
  pts.frustumCulled = false
  pts.userData.opacity = opacity
  return pts
}

/** Ceinture principale, Hildas, troyens de Jupiter, ceinture de Kuiper. */
export class Belts {
  readonly main: Points<BufferGeometry, ShaderMaterial>
  readonly trojans: Points<BufferGeometry, ShaderMaterial>
  readonly kuiper: Points<BufferGeometry, ShaderMaterial>
  readonly all: Points<BufferGeometry, ShaderMaterial>[]

  constructor(quality: 'high' | 'medium') {
    const k = quality === 'high' ? 1 : 0.5
    const rnd = mulberry(20260913)
    this.main = makePoints([...mainBelt(rnd, Math.round(24000 * k)), ...hildas(rnd, Math.round(1800 * k))], 0.85)
    this.trojans = makePoints(trojans(rnd, Math.round(5200 * k)), 0.8)
    this.kuiper = makePoints(kuiper(rnd, Math.round(26000 * k)), 0.7)
    this.all = [this.main, this.trojans, this.kuiper]
  }

  /** `asteroids` : ceinture principale, Hildas et troyens ; `kuiper` : objets transneptuniens. */
  update(days: number, A: number, p: number, sunOffset: Vector3, pixelRatio: number, asteroids: number, kuiper: number): void {
    for (const pts of this.all) {
      const w = pts === this.kuiper ? kuiper : asteroids
      pts.visible = w > 0.003
      const u = pts.material.uniforms
      u.uOpacity.value = pts.userData.opacity * w
      u.uDays.value = days
      u.uA.value = A
      u.uP.value = p
      u.uSunOffset.value.copy(sunOffset)
      u.uPixelRatio.value = pixelRatio
    }
  }
}
