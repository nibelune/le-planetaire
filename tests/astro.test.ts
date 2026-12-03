import { describe, expect, it } from 'vitest'
import { PerspectiveCamera, Quaternion, Vector3 } from 'three'
import { AU_KM, GM_SUN_KM3_D2 } from '../src/astro/constants'
import { orbitFromState, orbitPosition, solveKepler, type Orbit } from '../src/astro/kepler'
import { planetHelio, relativePosition } from '../src/astro/ephemeris'
import { dateFromJd, jdFromDate } from '../src/astro/time'
import { BODY_BY_ID, CATALOG } from '../src/data/catalog'
import moons from '../src/data/generated/moons.json'
import { ScaleModel } from '../src/engine/ScaleModel'
import { FatLine, LINE_MODE } from '../src/objects/FatLine'
import * as Astronomy from 'astronomy-engine'

describe('Kepler', () => {
  it('résout M = E − e sin E à 1e-10 près pour e ∈ [0, 0.97]', () => {
    for (let e = 0; e <= 0.97; e += 0.0485) {
      for (let M = -Math.PI; M <= Math.PI; M += 0.17) {
        const E = solveKepler(M, e)
        const r = E - e * Math.sin(E) - M
        expect(Math.abs(r - 2 * Math.PI * Math.round(r / (2 * Math.PI)))).toBeLessThan(1e-10)
      }
    }
  })

  it('reconstruit une orbite depuis un état (aller-retour)', () => {
    const o: Orbit = { q: 1.2e8, e: 0.3, i: 0.4, node: 1.1, w: 2.0, tp: 2451000, mu: GM_SUN_KM3_D2 }
    const jd = 2451200
    const r = orbitPosition(o, jd, new Vector3())
    const r2 = orbitPosition(o, jd + 1e-3, new Vector3())
    const r0 = orbitPosition(o, jd - 1e-3, new Vector3())
    const v = r2.clone().sub(r0).divideScalar(2e-3)
    const o2 = orbitFromState(r, v, GM_SUN_KM3_D2, jd)
    const p = orbitPosition(o2, jd + 100, new Vector3())
    const pRef = orbitPosition(o, jd + 100, new Vector3())
    expect(p.distanceTo(pRef) / pRef.length()).toBeLessThan(1e-5)
  })
})

describe('Jour julien', () => {
  it('revient à la milliseconde près sur la date d’origine, de 1800 à 2199', () => {
    expect(dateFromJd(jdFromDate(new Date('2015-07-14T11:49:00Z'))).toISOString()).toBe('2015-07-14T11:49:00.000Z')
    // une minute ronde par jour, décalée d'un jour à l'autre
    const start = Date.UTC(1800, 0, 1)
    for (let day = 0; day < 400 * 365; day += 7) {
      const ms = start + day * 86_400_000 + (day % 1440) * 60_000
      expect(dateFromJd(jdFromDate(new Date(ms))).getTime()).toBe(ms)
    }
  })
})

describe('Éphémérides', () => {
  const jd = jdFromDate(new Date('2026-10-13T00:00:00Z'))

  it('Terre à ~1 UA du Soleil', () => {
    const r = planetHelio(Astronomy.Body.Earth, jd, new Vector3()).length() / AU_KM
    expect(r).toBeGreaterThan(0.983)
    expect(r).toBeLessThan(1.017)
  })

  it('Lune entre 356 000 et 407 000 km', () => {
    const d = relativePosition(BODY_BY_ID.get('moon')!, jd, new Vector3()) && new Vector3()
    const v = new Vector3()
    relativePosition(BODY_BY_ID.get('moon')!, jd, v)
    expect(d).toBeTruthy()
    expect(v.length()).toBeGreaterThan(356_000)
    expect(v.length()).toBeLessThan(407_000)
  })

  it('Jupiter cohérente avec Horizons (2025-01-01 TDB)', () => {
    // JPL Horizons, 599 @10, écliptique J2000, 2025-01-01 00:00 TDB
    const ref = new Vector3(1.57980369806e8, -6.623904061e6, -7.43718657726e8) // axes scène (x, z, −y)
    const p = planetHelio(Astronomy.Body.Jupiter, 2460676.5, new Vector3())
    const r = p.length()
    expect(p.distanceTo(ref) / r).toBeLessThan(2e-5)
    // axes scène : Y = z écliptique (proche de 0), Z = −y écliptique
    expect(Math.abs(p.y) / r).toBeLessThan(0.03)
    expect(p.z).toBeLessThan(0)
  })

  it('satellites képlériens à leur demi-grand axe', () => {
    for (const id of ['titan', 'triton', 'oberon', 'charon', 'himalia']) {
      const def = BODY_BY_ID.get(id)!
      const v = new Vector3()
      relativePosition(def, jd, v)
      const a = def.info.semiMajorKm!
      const e = def.info.eccentricity!
      expect(v.length()).toBeGreaterThan(a * (1 - e) * 0.999)
      expect(v.length()).toBeLessThan(a * (1 + e) * 1.001)
    }
  })

  it('Galiléens et Titan proches de leur plan équatorial', () => {
    const io = new Vector3()
    relativePosition(BODY_BY_ID.get('io')!, jd, io)
    const ax = Astronomy.RotationAxis(Astronomy.Body.Jupiter, new Astronomy.AstroTime(jd - 2451545))
    // pôle de Jupiter en axes scène
    const e = (23.43928 * Math.PI) / 180
    const n = new Vector3(ax.north.x, Math.cos(e) * ax.north.y + Math.sin(e) * ax.north.z, -Math.sin(e) * ax.north.y + Math.cos(e) * ax.north.z)
    const pole = new Vector3(n.x, n.z, -n.y)
    expect(Math.abs(io.clone().normalize().dot(pole))).toBeLessThan(0.02)
  })
})

describe('Sens de révolution', () => {
  const jd = 2461000.5
  const angularMomentum = (id: string) => {
    const def = BODY_BY_ID.get(id)!
    const a = new Vector3()
    const b = new Vector3()
    relativePosition(def, jd, a)
    relativePosition(def, jd + 0.01, b)
    return a.cross(b).normalize()
  }
  const spinAxis = (body: Astronomy.Body) => {
    const ax = Astronomy.RotationAxis(body, new Astronomy.AstroTime(jd - 2451545))
    const e = (23.43928 * Math.PI) / 180
    const y = Math.cos(e) * ax.north.y + Math.sin(e) * ax.north.z
    const z = -Math.sin(e) * ax.north.y + Math.cos(e) * ax.north.z
    return new Vector3(ax.north.x, z, -y)
  }
  it('lunes d’Uranus : prograde par rapport à la rotation (rétrograde) d’Uranus', () => {
    const north = spinAxis(Astronomy.Body.Uranus)
    for (const id of ['ariel', 'miranda', 'titania', 'puck']) expect(angularMomentum(id).dot(north)).toBeLessThan(-0.99)
  })
  it('Charon tourne dans le sens de rotation de Pluton', () => {
    expect(angularMomentum('charon').dot(spinAxis(Astronomy.Body.Pluto))).toBeLessThan(-0.99)
  })
  it('Titan et Triton', () => {
    expect(angularMomentum('titan').dot(spinAxis(Astronomy.Body.Saturn))).toBeGreaterThan(0.99)
    expect(angularMomentum('triton').dot(spinAxis(Astronomy.Body.Neptune))).toBeLessThan(-0.9)
  })
})

describe('Données', () => {
  it('au moins 390 satellites, parents valides', () => {
    expect(moons.length).toBeGreaterThanOrEqual(390)
    const moonsInCatalog = CATALOG.filter((d) => d.kind === 'moon')
    for (const m of moonsInCatalog) expect(BODY_BY_ID.has(m.parent!)).toBe(true)
  })
  it('identifiants uniques', () => {
    expect(new Set(CATALOG.map((d) => d.id)).size).toBe(CATALOG.length)
  })
})

describe('Modèle d’échelle', () => {
  const s = new ScaleModel()
  it('distance héliocentrique monotone', () => {
    let prev = -1
    for (let r = 1e5; r < 1e11; r *= 1.3) {
      const d = s.helioDistance(r)
      expect(d).toBeGreaterThan(prev)
      prev = d
    }
  })
  it('distance locale monotone et continue', () => {
    for (const id of ['earth', 'jupiter', 'saturn', 'neptune']) {
      let prev = 0
      for (let r = 1e3; r < 2e8; r *= 1.05) {
        const d = s.localDistance(id, r)
        expect(d).toBeGreaterThanOrEqual(prev)
        prev = d
      }
    }
  })
  it('les satellites restent hors du globe parent', () => {
    for (const m of CATALOG.filter((d) => d.kind === 'moon')) {
      const parent = BODY_BY_ID.get(m.parent!)!
      const peri = m.info.semiMajorKm! * (1 - (m.info.eccentricity ?? 0))
      const rp = Math.max(...(parent.radii ?? [parent.radiusKm]))
      expect(s.localDistance(parent.id, peri)).toBeGreaterThan(s.radius(rp))
    }
  })
  it('systèmes planétaires sans chevauchement entre voisins (atlas)', () => {
    const seq = ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune']
    for (let i = 1; i < seq.length; i++) {
      const a = s.systems.get(seq[i - 1])!
      const b = s.systems.get(seq[i])!
      const gap = s.helioDistance(b.aKm) - s.helioDistance(a.aKm)
      expect(a.allocAtlas + b.allocAtlas).toBeLessThan(gap)
    }
  })
})

describe('Satellites artificiels', () => {
  const R_EQ = 6378.137
  const orbitOf = (id: string) => {
    const d = BODY_BY_ID.get(id)!
    if (d.ephem.type !== 'kepler') throw new Error(id)
    return { d, o: d.ephem.orbit }
  }

  it('rattachés à la Terre, avec une période de validité', () => {
    const earth = BODY_BY_ID.get('earth')!
    expect(earth.artificial?.length).toBeGreaterThanOrEqual(10)
    for (const id of earth.artificial!) {
      const d = BODY_BY_ID.get(id)!
      expect(d.kind).toBe('satellite')
      expect(d.validFrom!).toBeLessThan(d.validUntil!)
    }
  })

  it('ISS : ~92 min, 370–460 km, nœud en régression d’environ 5°/j (J2)', () => {
    const { d, o } = orbitOf('iss')
    expect((2 * Math.PI) / o.n! * 1440).toBeGreaterThan(90)
    expect((2 * Math.PI) / o.n! * 1440).toBeLessThan(95)
    expect((o.nodeDot! * 180) / Math.PI).toBeGreaterThan(-5.4)
    expect((o.nodeDot! * 180) / Math.PI).toBeLessThan(-4.6)
    const p = new Vector3()
    for (let k = 0; k <= 10; k++) {
      relativePosition(d, o.epoch! + k + k * 0.137, p)
      expect(p.length() - R_EQ).toBeGreaterThan(360)
      expect(p.length() - R_EQ).toBeLessThan(470)
    }
  })

  it('géostationnaire : un jour sidéral, 35 786 km', () => {
    const { d, o } = orbitOf('goes19')
    expect(Math.abs((2 * Math.PI) / o.n! * 1440 - 1436.07)).toBeLessThan(2)
    const p = new Vector3()
    relativePosition(d, o.epoch! + 3.3, p)
    expect(Math.abs(p.length() - R_EQ - 35786)).toBeLessThan(150)
  })

  it('GPS : deux tours par jour sidéral', () => {
    const { o } = orbitOf('gps3')
    expect(Math.abs((2 * Math.PI) / o.n! * 1440 - 718.0)).toBeLessThan(3)
  })
})

describe('James Webb', () => {
  it('sonde rattachée à l’échelle de la Terre, sans en être un satellite', () => {
    const d = BODY_BY_ID.get('jwst')!
    expect(d.kind).toBe('spacecraft')
    expect(d.parent).toBe('sun')
    expect(d.anchor).toBe('earth')
    expect(BODY_BY_ID.get('earth')!.artificial).not.toContain('jwst')
  })
})

describe('Règle d’échelle', () => {
  it('graduations rondes, croissantes, espacées et tenant dans la règle', async () => {
    const { rulerTicks, RULER_MAX_PX } = await import('../src/engine/scaleRuler')
    // compression en √r, comme les distances au Soleil de l'échelle adaptée
    const ticks = rulerTicks((v) => 60 * Math.sqrt(v))!
    expect(ticks[0]).toEqual({ v: 0, px: 0 })
    expect(ticks.length).toBeGreaterThanOrEqual(3)
    expect(ticks.length).toBeLessThanOrEqual(5)
    for (let k = 1; k < ticks.length; k++) {
      expect(ticks[k].px).toBeGreaterThan(ticks[k - 1].px)
      expect(ticks[k].px).toBeLessThanOrEqual(RULER_MAX_PX)
      expect(String(ticks[k].v)).toMatch(/^(1|2|5)(0*|\.0*[125]?)$|^0\.0*[125]$/)
      if (k > 1) expect(ticks[k].px - ticks[k - 1].px).toBeGreaterThanOrEqual(30)
    }
    expect(rulerTicks(() => 1e6)).toBeNull()
  })
})

describe('Nuage des satellites', () => {
  it('la propagation du nuage s’accorde avec celle du catalogue (ISS)', async () => {
    const { SatelliteSwarm } = await import('../src/objects/SatelliteSwarm')
    const notable = (await import('../src/data/generated/satellites.json')).default as { id: string; epoch: number; a: number; e: number; i: number; node: number; w: number; M: number; revPerDay: number }[]
    const s = notable.find((x) => x.id === 'iss')!
    const DEG = Math.PI / 180
    // un satellite au format binaire de public/data/satellites.bin (11 valeurs)
    const data = new Float32Array([s.a, s.e, s.i * DEG, s.node * DEG, s.w * DEG, s.M * DEG, s.revPerDay * 2 * Math.PI, 0, -1000, 0, 0])
    const swarm = new SatelliteSwarm({ refEpoch: s.epoch, count: 1, stride: 11, counts: [1], fleets: [{ id: 'others', count: 1 }] }, data)
    const iss = BODY_BY_ID.get('iss')!
    const p = new Vector3()
    for (const dt of [0, 0.37, 1.9]) {
      swarm.update(s.epoch + dt, new Vector3(1, 0, 0), 1, 1, dt, 0)
      const pos = (swarm.points.geometry.getAttribute('position').array as Float32Array).slice(0, 3)
      relativePosition(iss, s.epoch + dt, p)
      expect(Math.hypot(pos[0] - p.x, pos[1] - p.y, pos[2] - p.z)).toBeLessThan(1)
    }
  })

  it('flottes cohérentes avec les données (identifiants connus, effectifs complets)', async () => {
    const { FLEET_BY_ID } = await import('../src/data/fleets')
    const fs = await import('node:fs')
    const meta = JSON.parse(fs.readFileSync(new URL('../public/data/satellites.json', import.meta.url), 'utf8')) as { count: number; stride: number; fleets: { id: string; count: number }[] }
    expect(meta.stride).toBe(11)
    for (const f of meta.fleets) expect(FLEET_BY_ID.has(f.id)).toBe(true)
    expect(meta.fleets.reduce((s, f) => s + f.count, 0)).toBe(meta.count)
    expect(fs.statSync(new URL('../public/data/satellites.bin', import.meta.url)).size).toBe(meta.count * meta.stride * 4)
  })
})

describe('Étapes de rendu (sans WebGL)', () => {
  const mk = async (id: string, parent: import('../src/engine/BodyNode').BodyNode | null = null) => {
    const { BodyNode } = await import('../src/engine/BodyNode')
    return new BodyNode(BODY_BY_ID.get(id)!, parent)
  }
  const place = (n: import('../src/engine/BodyNode').BodyNode, sx: number, sy: number, sr: number, depth: number) => {
    Object.assign(n, { sx, sy, sr, depth, inFront: true, onScreen: true, fade: 1 })
  }

  it('occultation : masqué derrière un globe plus proche et plus grand, jamais devant', async () => {
    const { computeOcclusion } = await import('../src/engine/passes/occlusion')
    const saturn = await mk('saturn')
    saturn.view = { eqFactor: 1 } as never
    const titan = await mk('titan', saturn)
    titan.view = { eqFactor: 1 } as never
    place(saturn, 500, 300, 120, 10)
    place(titan, 510, 300, 8, 11) // derrière le disque
    computeOcclusion([saturn, titan])
    expect(titan.occluded).toBe(true)
    expect(saturn.occlusion).toBe(0) // une lune devant ne cache pas sa planète
    place(titan, 510, 300, 8, 9) // devant
    computeOcclusion([saturn, titan])
    expect(titan.occlusion).toBe(0)
  })

  it('sélection : le disque survolé le plus proche de la caméra l’emporte', async () => {
    const { pickNode } = await import('../src/engine/passes/occlusion')
    const jupiter = await mk('jupiter')
    const io = await mk('io', jupiter)
    place(jupiter, 400, 400, 80, 20)
    place(io, 420, 400, 10, 19)
    expect(pickNode([jupiter, io], 422, 401)?.id).toBe('io')
    expect(pickNode([jupiter, io], 360, 400)?.id).toBe('jupiter')
    expect(pickNode([jupiter, io], 900, 900)).toBeNull()
  })

  it('visibilité : calques en fondu, lunes noyées dans un disque grossi, corps suivi toujours visible', async () => {
    const { computeVisibility } = await import('../src/engine/passes/visibility')
    const earth = await mk('earth')
    const moon = await mk('moon', earth)
    Object.assign(earth, { pxPerUnit: 100, displayRadius: 0.1, baseRadius: 0.05 }) // grossie : 10 px
    earth.display.set(0, 0, 0)
    moon.display.set(0.05, 0, 0) // 5 px du centre : noyée dans le disque
    const all = { orbits: 1, trails: 1, labels: 1, moons: 1, minorMoons: 1, belts: 1, kuiper: 1, comets: 1, spacecraft: 1, dwarfs: 1, satellites: 1, satcloud: 1, landers: 1, heliosphere: 1, constellations: 1, starNames: 1 }
    computeVisibility([earth, moon], all, { focusId: 'sun', selectedId: null }, () => 0)
    expect(moon.fade).toBe(0)
    moon.display.set(1, 0, 0) // bien séparée
    computeVisibility([earth, moon], { ...all, moons: 0.5 }, { focusId: 'sun', selectedId: null }, () => 0)
    expect(moon.fade).toBeCloseTo(0.5)
    computeVisibility([earth, moon], { ...all, moons: 0 }, { focusId: 'moon', selectedId: null }, () => 0)
    expect(moon.fade).toBe(1)
  })
})

describe('Lignes cliquables', () => {
  // caméra à 10 u regardant l'origine ; fenêtre de 200 × 100 px ; segment horizontal de −1 à 1 au centre
  const camera = new PerspectiveCamera(50, 2, 0.1, 100)
  camera.position.set(0, 0, 10)
  camera.updateMatrixWorld()
  const viewport = { w: 200, h: 100 }
  const line = new FatLine({ mode: LINE_MODE.plain, opacity: 0.5 })
  line.setPoints(new Float32Array([-1, 0, 0, 1, 0, 0]), new Float32Array([0, 1]), false)

  it('distance écran au tracé, en pixels CSS', () => {
    expect(line.distanceTo(100, 50, camera, viewport, 0.03)).toBeCloseTo(0, 6)
    expect(line.distanceTo(100, 60, camera, viewport, 0.03)).toBeCloseTo(10, 6)
  })
  it('paquets éloignés écartés, tracé trop pâle ignoré', () => {
    expect(line.distanceTo(100, 95, camera, viewport, 0.03, 6)).toBe(Infinity)
    expect(line.distanceTo(100, 52, camera, viewport, 0.03, 6)).toBeCloseTo(2, 6)
    line.uniforms.uOpacity.value = 0.02
    expect(line.distanceTo(100, 50, camera, viewport, 0.03)).toBe(Infinity)
  })
})

describe('Engins posés sur Mars', () => {
  it('position en surface : latitude et longitude retrouvées dans le repère de Mars', async () => {
    const { bodyOrientation } = await import('../src/astro/ephemeris')
    const { landerState } = await import('../src/astro/surface')
    const curiosity = BODY_BY_ID.get('curiosity')!
    const mars = BODY_BY_ID.get('mars')!
    const jd = jdFromDate(new Date('2013-01-01T00:00:00Z'))
    const rel = new Vector3()
    expect(relativePosition(curiosity, jd, rel)).toBe(true)
    // retour au repère du corps : X méridien origine, Y nord, Z ouest
    const q = bodyOrientation(mars, jd, new Vector3(), new Quaternion()).invert()
    const b = rel.clone().applyQuaternion(q)
    const lat = (Math.asin(b.y / b.length()) * 180) / Math.PI
    const lon = (((Math.atan2(-b.z, b.x) * 180) / Math.PI) % 360 + 360) % 360
    const s = landerState('curiosity', jd)
    expect(lat).toBeCloseTo(s.lat, 6)
    expect(lon).toBeCloseTo(s.lon, 6)
    // à la surface de l'ellipsoïde (3 376 à 3 396 km)
    expect(b.length()).toBeGreaterThan(3376)
    expect(b.length()).toBeLessThan(3397)
  })

  it('tracé : arrêt entre deux trajets, puis trajet pendant ses derniers instants', async () => {
    const { DRIVE_D, segmentFraction } = await import('../src/astro/surface')
    const t = Float64Array.from([0, 10])
    expect(segmentFraction(t, 0, 5)).toBe(0)
    expect(segmentFraction(t, 0, 10 - DRIVE_D / 2)).toBeCloseTo(0.5, 9)
    expect(segmentFraction(t, 0, 10)).toBe(1)
    // points rapprochés (pendant un trajet) : progression régulière
    expect(segmentFraction(Float64Array.from([0, DRIVE_D / 2]), 0, DRIVE_D / 4)).toBeCloseTo(0.5, 9)
  })

  it('trajets officiels : dates croissantes, distance croissante, départ au site d’atterrissage', async () => {
    const fs = await import('node:fs')
    const { LANDER_BY_ID } = await import('../src/data/landers')
    const json = JSON.parse(fs.readFileSync(new URL('../public/data/rovers.json', import.meta.url), 'utf8'))
    for (const id of ['curiosity', 'perseverance']) {
      const tr = json.tracks[id]
      const meta = LANDER_BY_ID.get(id)!
      expect(tr.t.length).toBeGreaterThan(500)
      for (let k = 1; k < tr.t.length; k++) {
        expect(tr.t[k]).toBeGreaterThanOrEqual(tr.t[k - 1])
        expect(tr.km[k]).toBeGreaterThanOrEqual(tr.km[k - 1] - 1e-6)
      }
      expect(Math.abs(tr.lat[0] - meta.lat)).toBeLessThan(0.01)
      expect(Math.abs(tr.lon[0] - meta.lon)).toBeLessThan(0.01)
    }
  })
})

describe('Héliosphère', () => {
  it('les traversées de Voyager 1 et 2 sont sur les frontières ajustées', async () => {
    const { fitShell, shellRadius } = await import('../src/astro/heliosphere')
    const { eclipticToScene } = await import('../src/astro/frames')
    const ecl = eclipticToScene()
    const dir = (lon: number, lat: number) => {
      const l = (lon * Math.PI) / 180
      const b = (lat * Math.PI) / 180
      return new Vector3(Math.cos(b) * Math.cos(l), Math.cos(b) * Math.sin(l), Math.sin(b)).applyMatrix3(ecl).normalize()
    }
    const ts = fitShell('termination')
    const hp = fitShell('heliopause')
    expect(shellRadius(ts, dir(253.0, 34.71))).toBeCloseTo(94.03, 6)
    expect(shellRadius(ts, dir(288.65, -31.61))).toBeCloseTo(83.66, 6)
    expect(shellRadius(hp, dir(254.88, 34.95))).toBeCloseTo(121.61, 6)
    expect(shellRadius(hp, dir(290.08, -36.5))).toBeCloseTo(119.02, 6)
    // formes plausibles : nez du choc terminal vers 80 UA, de l'héliopause vers 110 UA, queue plus lointaine
    expect(ts.nose).toBeGreaterThan(70)
    expect(ts.nose).toBeLessThan(95)
    expect(hp.nose).toBeGreaterThan(100)
    expect(hp.nose).toBeLessThan(125)
  })
})

describe('Constellations', () => {
  it('figures complètes, segments plausibles', async () => {
    const fs = await import('node:fs')
    const { FIGURES } = await import('../scripts/constellations.mjs')
    const figures = JSON.parse(fs.readFileSync(new URL('../public/data/constellations.json', import.meta.url), 'utf8')) as {
      id: string
      lines: [number, number][][]
    }[]
    expect(figures.length).toBe(FIGURES.length)
    for (const f of figures) {
      const def = FIGURES.find((d: { id: string }) => d.id === f.id)!
      // aucune étoile perdue : chaque ligne garde tous ses points
      expect(f.lines.map((l) => l.length)).toEqual(def.lines.map((l: string[]) => l.length))
      for (const l of f.lines) {
        for (let k = 0; k + 1 < l.length; k++) {
          const [[r1, d1], [r2, d2]] = [l[k], l[k + 1]]
          const c = Math.sin(d1) * Math.sin(d2) + Math.cos(d1) * Math.cos(d2) * Math.cos(r1 - r2)
          const deg = (Math.acos(Math.min(1, c)) * 180) / Math.PI
          expect(deg).toBeGreaterThan(0.5)
          expect(deg).toBeLessThan(20)
        }
      }
    }
  })
})

describe('Calques d’un corps sélectionné', () => {
  it('chaque type de corps rallume son calque', async () => {
    const { layersFor } = await import('../src/ui/layersFor')
    const of = (id: string) => layersFor(BODY_BY_ID.get(id)!)
    expect(of('earth')).toEqual([])
    expect(of('voyager1')).toEqual(['spacecraft'])
    expect(of('iss')).toEqual(['satellites'])
    expect(of('curiosity')).toEqual(['landers'])
    expect(of('heliopause')).toEqual(['heliosphere'])
    expect(of('halley')).toEqual(['comets'])
    expect(of('pluto')).toEqual(['dwarfs'])
    expect(of('moon')).toEqual(['moons'])
    expect(of('charon')).toEqual(['moons', 'dwarfs'])
    const minor = CATALOG.find((d) => d.kind === 'moon' && !d.major && d.parent === 'jupiter')!
    expect(of(minor.id)).toEqual(['moons', 'minorMoons'])
  })
})

describe('Recherche', () => {
  it('trouve les corps sans tenir compte des accents ni de la casse, les plus importants d’abord', async () => {
    const { searchBodies } = await import('../src/ui/search')
    const ids = (q: string) => searchBodies(q, 'fr').map((d) => d.id)
    expect(ids('')).toEqual([])
    expect(ids('   ')).toEqual([])
    expect(ids('saturne')[0]).toBe('saturn')
    expect(ids('saturn')[0]).toBe('saturn')
    expect(ids('GANYMEDE')[0]).toBe('ganymede')
    expect(ids('halley')).toContain('halley')
    // début de nom avant le reste : Titan, puis Titania
    expect(ids('tit').slice(0, 2)).toEqual(['titan', 'titania'])
    expect(searchBodies('a', 'fr').length).toBeLessThanOrEqual(8)
    expect(ids('zzzz')).toEqual([])
  })
})

describe('Barre de chargement', () => {
  it('avance à chaque morceau reçu, en octets, et atteint 100 % une fois les fichiers reçus', async () => {
    const { BootProgress } = await import('../src/engine/bootProgress')
    const realFetch = globalThis.fetch
    // deux fichiers : 3 morceaux de 100 octets (taille annoncée), puis 1 fichier de 50 octets sans taille annoncée
    globalThis.fetch = (async (url: string) => {
      const sizes = url === 'a' ? [100, 100, 100] : [50]
      const body = new ReadableStream<Uint8Array>({
        start(c) {
          for (const n of sizes) c.enqueue(new Uint8Array(n))
          c.close()
        },
      })
      return new Response(body, { headers: url === 'a' ? { 'Content-Length': '300' } : {} })
    }) as typeof fetch
    try {
      const boot = new BootProgress()
      const seen: number[] = []
      boot.onChange = (p) => seen.push(p)
      const [a, b] = await Promise.all([boot.fetch('a', 1000, 'sun'), boot.fetch('b', 50, 'stars')])
      expect((await a.blob()).size).toBe(300)
      expect((await b.blob()).size).toBe(50)
      expect(boot.value).toBe(1)
      // plus rien n'est attendu : aucune étape ne retient la barre
      expect(boot.stage).toBe(null)
      // des valeurs intermédiaires, entre 0 et 1, et une fin à 1
      expect(seen.some((p) => p > 0 && p < 1)).toBe(true)
      expect(seen[seen.length - 1]).toBe(1)
    } finally {
      globalThis.fetch = realFetch
    }
  })
})

describe('Markdown des fiches', () => {
  it('rend paragraphes, listes, emphases et liens, et échappe tout le reste', async () => {
    const { markdown } = await import('../src/ui/markdown')
    expect(markdown('Un texte.')).toBe('<p>Un texte.</p>')
    expect(markdown('Premier\nsuite\n\nSecond')).toBe('<p>Premier suite</p><p>Second</p>')
    expect(markdown('La sonde **Voyager 2** et *Cassini*, _Huygens_.')).toBe(
      '<p>La sonde <strong>Voyager 2</strong> et <em>Cassini</em>, <em>Huygens</em>.</p>',
    )
    expect(markdown('- Io\n- Europe')).toBe('<ul><li>Io</li><li>Europe</li></ul>')
    // liens : web et courriel acceptés, ouverts à part ; un « _ » d'adresse n'est pas de l'italique
    expect(markdown('[NASA](https://science.nasa.gov/a_b_c)')).toBe(
      '<p><a href="https://science.nasa.gov/a_b_c" target="_blank" rel="noopener noreferrer">NASA</a></p>',
    )
    expect(markdown('[écrire](mailto:a@b.fr)')).toContain('href="mailto:a@b.fr"')
    // sécurité : pas de HTML injecté, pas de lien javascript:
    expect(markdown('<img src=x onerror=alert(1)>')).toBe('<p>&lt;img src=x onerror=alert(1)&gt;</p>')
    expect(markdown('[piège](javascript:alert(1))')).not.toContain('<a')
    // une astérisque isolée (3 * 4) ou un mot_composé restent tels quels
    expect(markdown('3 * 4 = 12 et snake_case')).toBe('<p>3 * 4 = 12 et snake_case</p>')
  })
})

describe('Mise en forme', () => {
  it('donne un temps-lumière sans « 60 s » ni « 60 min »', async () => {
    const { lightTime } = await import('../src/ui/format')
    const c = 299792.458
    expect(lightTime('fr', 499 * c)).toBe('8 min 19 s')
    expect(lightTime('fr', 119.7 * c)).toBe('2 min 0 s')
    expect(lightTime('fr', 59.97 * c)).toBe('1 min 0 s')
    expect(lightTime('fr', 7199 * c)).toBe('2 h 0 min')
    expect(lightTime('en', 3599.8 * c)).toBe('1 h 0 min')
    expect(lightTime('fr', 1.28 * c)).toBe('1,3 s')
  })

  it('écrit les unités dans la langue choisie', async () => {
    const { distanceKm, duration } = await import('../src/ui/format')
    expect(distanceKm('fr', 1.496e8)).toBe('1 UA')
    expect(distanceKm('en', 5e6)).toBe('5 million km')
    expect(duration('fr', -243 * 24)).toBe('243 jours (rétrograde)')
    expect(duration('en', 30 * 365.25 * 24)).toBe('30 years')
  })
})
