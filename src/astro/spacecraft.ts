import { fetchOk } from '../data/load'
import { Vector3 } from 'three'

/** Trajectoires de sondes (Horizons) chargées depuis public/data/spacecraft.bin. */
export interface TrackIndex {
  id: string
  offset: number
  count: number
  start: number
  end: number
}

export interface Track extends TrackIndex {
  /** 8 doubles par échantillon : jd, x, y, z (écliptique, km), planète, rx, ry, rz */
  data: Float64Array
}

export class SpacecraftTracks {
  readonly tracks = new Map<string, Track>()
  planets: string[] = []

  static async load(baseUrl: string): Promise<SpacecraftTracks> {
    const t = new SpacecraftTracks()
    const [idx, bin] = await Promise.all([
      fetchOk(baseUrl + 'data/spacecraft.json').then((r) => r.json() as Promise<{ planets: string[]; craft: TrackIndex[] }>),
      fetchOk(baseUrl + 'data/spacecraft.bin').then((r) => r.arrayBuffer()),
    ])
    t.planets = idx.planets
    for (const c of idx.craft) {
      t.tracks.set(c.id, { ...c, data: new Float64Array(bin, c.offset, c.count * 8) })
    }
    return t
  }

  range(id: string): [number, number] | null {
    const tr = this.tracks.get(id)
    return tr ? [tr.start, tr.end] : null
  }

  /** Index k tel que t_k ≤ jd < t_{k+1} (recherche dichotomique). */
  private locate(tr: Track, jd: number): number {
    const d = tr.data
    let lo = 0
    let hi = tr.count - 1
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1
      if (d[mid * 8] <= jd) lo = mid
      else hi = mid
    }
    return lo
  }

  /** Position héliocentrique (axes scène, km) par interpolation d'Hermite cubique. */
  position(id: string, jd: number, out: Vector3): boolean {
    const tr = this.tracks.get(id)
    if (!tr || jd < tr.start || jd > tr.end) return false
    const d = tr.data
    const n = tr.count
    const k = this.locate(tr, jd)
    const k1 = Math.min(n - 1, k + 1)
    const t0 = d[k * 8]
    const t1 = d[k1 * 8]
    const h = t1 - t0 || 1
    const s = (jd - t0) / h
    const km = Math.max(0, k - 1)
    const k2 = Math.min(n - 1, k1 + 1)
    const s2 = s * s
    const s3 = s2 * s
    const h00 = 2 * s3 - 3 * s2 + 1
    const h10 = s3 - 2 * s2 + s
    const h01 = -2 * s3 + 3 * s2
    const h11 = s3 - s2
    const res = [0, 0, 0]
    for (let c = 1; c <= 3; c++) {
      const p0 = d[k * 8 + c]
      const p1 = d[k1 * 8 + c]
      // tangentes par différences finies (pas non uniformes), ramenées à l'intervalle h
      const m0 = k > 0 ? ((p1 - d[km * 8 + c]) / (t1 - d[km * 8] || 1)) * h : p1 - p0
      const m1 = k2 > k1 ? ((d[k2 * 8 + c] - p0) / (d[k2 * 8] - t0 || 1)) * h : p1 - p0
      res[c - 1] = h00 * p0 + h10 * m0 + h01 * p1 + h11 * m1
    }
    // écliptique → scène
    out.set(res[0], res[2], -res[1])
    return true
  }

  /** Échantillons (scène, km) entre deux dates, pour tracer la trajectoire. */
  samples(id: string, from: number, to: number, maxPoints = 4000): { jd: Float64Array; pos: Float64Array; planet: Uint8Array } | null {
    const tr = this.tracks.get(id)
    if (!tr) return null
    const d = tr.data
    const a = this.locate(tr, Math.max(from, tr.start))
    const b = Math.min(tr.count - 1, this.locate(tr, Math.min(to, tr.end)) + 1)
    const total = b - a + 1
    const stride = Math.max(1, Math.ceil(total / maxPoints))
    const count = Math.ceil(total / stride)
    const jd = new Float64Array(count)
    const pos = new Float64Array(count * 3)
    const planet = new Uint8Array(count)
    for (let i = 0, k = a; i < count; i++, k = Math.min(b, k + stride)) {
      jd[i] = d[k * 8]
      planet[i] = d[k * 8 + 4]
      pos[i * 3] = d[k * 8 + 1]
      pos[i * 3 + 1] = d[k * 8 + 3]
      pos[i * 3 + 2] = -d[k * 8 + 2]
    }
    return { jd, pos, planet }
  }

  /** Échantillons planétocentriques (scène, km) pour une planète donnée, dans une fenêtre de dates. */
  boundSamples(id: string, planet: string, from: number, to: number): { jd: Float64Array; rel: Float64Array } | null {
    const tr = this.tracks.get(id)
    const pIdx = this.planets.indexOf(planet)
    if (!tr || pIdx <= 0) return null
    const d = tr.data
    const jds: number[] = []
    const out: number[] = []
    const a = this.locate(tr, Math.max(from, tr.start))
    const b = this.locate(tr, Math.min(to, tr.end))
    for (let k = a; k <= b; k++) {
      if (d[k * 8 + 4] !== pIdx) continue
      jds.push(d[k * 8])
      out.push(d[k * 8 + 5], d[k * 8 + 7], -d[k * 8 + 6])
    }
    return jds.length >= 2 ? { jd: new Float64Array(jds), rel: new Float64Array(out) } : null
  }
}
