import { BoxGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial, SphereGeometry, type Material } from 'three'
import { box, dish, mats, mesh, panel, prism, rod, v, type CraftModel } from './spacecraftModels'

/**
 * Modèles 3D procéduraux des satellites artificiels, en mètres, à leurs dimensions réelles.
 * Repère du modèle : +Y vers la Terre (nadir) pour les satellites pointés vers la Terre, ou axe de visée
 * pour les télescopes ; +Z dans le sens du vol ; ailes solaires articulées autour de X, cellules vers +Y.
 */

let amber: MeshStandardMaterial | null = null
/** couvertures photovoltaïques ambrées de l'ISS */
const amberCells = () => (amber ??= new MeshStandardMaterial({ color: '#a8733a', roughness: 0.34, metalness: 0.55 }))

/** Couverture solaire souple (cellules vers +Y, revers blanc). */
function blanket(w: number, d: number, mat: Material, x = 0, y = 0, z = 0): Mesh {
  const m = mats()
  return mesh(new BoxGeometry(w, 0.04, d), [m.white, m.white, mat, m.white, m.white, m.white], x, y, z)
}

/** Cylindre d'axe X (modules pressurisés transverses). */
function cylX(r: number, x0: number, x1: number, mat: Material, y = 0, z = 0): Mesh {
  const c = mesh(new CylinderGeometry(r, r, Math.abs(x1 - x0), 24), mat, (x0 + x1) / 2, y, z)
  c.rotation.z = Math.PI / 2
  return c
}

/** Cylindre d'axe Z (modules dans le sens du vol). */
function cylZ(r: number, z0: number, z1: number, mat: Material, x = 0, y = 0, r1 = r): Mesh {
  const c = mesh(new CylinderGeometry(r1, r, Math.abs(z1 - z0), 24), mat, x, y, (z0 + z1) / 2)
  c.rotation.x = Math.PI / 2
  return c
}

/** Aile de panneaux rigides le long de ±X, depuis le bord du corps. */
function wing(side: 1 | -1, n: number, pw: number, pd: number, from: number, yokeLen = 0.6): Group {
  const g = new Group()
  const start = from + yokeLen
  for (let k = 0; k < n; k++) g.add(panel(pw, pd, side * (start + pw / 2 + k * (pw + 0.06)), 0, 0))
  g.add(rod(v(side * from, 0, 0), v(side * start, 0, 0), 0.05, mats().metal))
  return g
}

// ------------------------------------------------------------------------------------------ stations

function iss(): CraftModel {
  const m = mats()
  const root = new Group()
  const trussY = -4.5
  // poutre intégrée (109 m) au-dessus des modules (côté zénith = −Y)
  root.add(box(109, 2.6, 3.0, m.metal, 0, trussY, 0))
  for (const x of [-21, -7, 7, 21]) root.add(box(1.2, 3.4, 3.6, m.white, x, trussY, 0))
  // segment américain (avant) et russe (arrière), le long du vol
  root.add(cylZ(2.2, 8.5, 15.7, m.white)) // Harmony
  root.add(cylZ(2.1, 0, 8.5, m.white)) // Destiny
  root.add(cylZ(2.25, -6, 0, m.white)) // Unity
  root.add(cylZ(2.05, -18.6, -6, m.white)) // Zarya
  root.add(cylZ(2.1, -31.7, -18.6, m.white, 0, 0, 1.4)) // Zvezda
  root.add(cylZ(1.35, -38, -31.7, m.white)) // vaisseau Progress
  root.add(cylZ(1.85, 15.7, 22.5, m.white, 0, 0, 1.0)) // Crew Dragon
  root.add(cylX(2.2, 2.2, 9.2, m.white, 0, 12)) // Columbus
  root.add(cylX(2.2, -2.2, -13.4, m.white, 0, 12)) // Kibo
  root.add(box(4.5, 1.2, 5, m.silver, -16, 0.5, 12)) // plate-forme exposée de Kibo
  root.add(cylX(2.2, -2.2, -9, m.white, 0, -3)) // Tranquility
  root.add(mesh(new SphereGeometry(1.1, 16, 12), m.dark, -7.5, 1.9, -3)) // Cupola
  // radiateurs thermiques
  for (const s of [1, -1]) root.add(box(3.4, 0.12, 22, m.white, s * 15, trussY + 1.6, 12))
  // panneaux russes de Zvezda
  for (const s of [1, -1]) root.add(blanket(10, 3, m.cells, s * 7.5, 0, -27))
  // quatre paires d'ailes (P4, P6, S4, S6) : couvertures de 34 m, tournant autour de la poutre (joints α)
  const wings: Group[] = []
  for (const xc of [-49, -35, 35, 49]) {
    const g = new Group()
    g.position.set(xc, trussY, 0)
    for (const zs of [1, -1]) {
      for (const dx of [-2.45, 2.45]) g.add(blanket(4.6, 34, amberCells(), dx, 0, zs * 18.5))
      g.add(rod(v(0, 0, zs * 1.5), v(0, 0, zs * 35.5), 0.12, m.metal, 6))
    }
    wings.push(g)
    root.add(g)
  }
  return { root, radius: 66, pointing: 'earth', spin: 0, wings, until: [] }
}

function tiangong(): CraftModel {
  const m = mats()
  const root = new Group()
  // Tianhe (module cœur) dans le sens du vol, nœud avant et cargo Tianzhou à l'arrière
  root.add(cylZ(2.1, -8, 2, m.white, 0, 0, 1.4))
  root.add(cylZ(1.4, 2, 5, m.white))
  root.add(mesh(new SphereGeometry(1.5, 20, 14), m.white, 0, 0, 6.4))
  root.add(cylZ(1.7, -18.5, -8, m.white, 0, 0, 1.7))
  // laboratoires Wentian et Mengtian de part et d'autre : la station en « T »
  for (const s of [1, -1]) root.add(cylX(2.1, s * 1.4, s * 19.3, m.white, 0, 6.4))
  // grandes ailes des laboratoires (≈ 27 m) tournant autour de leur axe
  const wings: Group[] = []
  for (const s of [1, -1]) {
    const g = new Group()
    g.position.set(s * 15, 0, 6.4)
    for (const zs of [1, -1]) {
      g.add(blanket(4.2, 26, m.cells, 0, 0, zs * 15.5))
      g.add(rod(v(0, 0, zs * 2.1), v(0, 0, zs * 28.5), 0.1, m.metal, 6))
    }
    wings.push(g)
    root.add(g)
  }
  return { root, radius: 35, pointing: 'earth', spin: 0, wings, until: [] }
}

// ------------------------------------------------------------------------------------------ télescopes

function hubble(): CraftModel {
  const m = mats()
  const root = new Group()
  // tube optique (13,2 m) visant +Y, revêtement aluminisé, porte d'ouverture entrebâillée
  root.add(prism(2.1, 9.4, 32, m.silver, 1.9))
  root.add(prism(2.2, 3.8, 32, m.silver, -4.7))
  root.add(prism(2.12, 0.25, 32, m.dark, -2.7))
  const door = mesh(new CylinderGeometry(2.1, 2.1, 0.12, 32), m.silver, 0, 6.7, -2.1)
  door.rotation.x = -1.9
  root.add(door)
  // deux ailes rigides (SA3) et deux antennes grand gain sur mâts
  const wings: Group[] = []
  for (const s of [1, -1] as const) {
    const g = new Group()
    g.position.y = -1.2
    g.add(panel(5.0, 2.6, s * 4.9, 0, 0))
    g.add(rod(v(s * 2.15, 0, 0), v(s * 2.4, 0, 0), 0.08, m.metal))
    wings.push(g)
    root.add(g)
  }
  for (const s of [1, -1]) {
    root.add(rod(v(0, 0.5, s * 2.1), v(0, 0.5, s * 3.6), 0.05, m.metal))
    const d = dish(0.66, 0.18, true)
    d.position.set(0, 0.5, s * 3.7)
    d.rotation.x = (s * Math.PI) / 2
    root.add(d)
  }
  return { root, radius: 10, pointing: 'earth', spin: 0, wings, until: [] }
}

function chandra(): CraftModel {
  const m = mats()
  const root = new Group()
  // tube du télescope à rayons X (visée +Y), module de servitude et instruments à l'arrière
  root.add(prism(1.25, 9.5, 8, m.gold, 3.4))
  root.add(prism(1.3, 0.6, 8, m.white, 8.4))
  root.add(prism(1.9, 2.0, 8, m.silver, -2.2))
  root.add(prism(0.9, 1.4, 8, m.gold, -3.9))
  const wings: Group[] = []
  for (const s of [1, -1] as const) {
    const w = wing(s, 3, 2.3, 2.0, 1.9, 0.9)
    w.position.y = -2.2
    wings.push(w)
    root.add(w)
  }
  return { root, radius: 11.5, pointing: 'earth', spin: 0, wings, until: [] }
}

function tess(): CraftModel {
  const m = mats()
  const root = new Group()
  root.add(prism(0.6, 0.8, 6, m.gold, 0))
  // quatre caméras alignées, pare-soleil
  for (const z of [-0.48, -0.16, 0.16, 0.48]) {
    const cam = mesh(new CylinderGeometry(0.15, 0.13, 0.5, 16), m.black, 0, 0.7, z)
    cam.rotation.x = z * 0.5
    root.add(cam)
  }
  root.add(box(0.5, 0.06, 1.3, m.silver, 0, 0.42, 0))
  const wings: Group[] = [wing(1, 2, 0.85, 0.95, 0.55, 0.15), wing(-1, 2, 0.85, 0.95, 0.55, 0.15)]
  for (const w of wings) root.add(w)
  const d = dish(0.35, 0.09, false)
  d.position.y = -0.45
  d.rotation.x = Math.PI
  root.add(d)
  return { root, radius: 2.4, pointing: 'earth', spin: 0, wings, until: [] }
}

// ------------------------------------------------------------------------------------------ satellites génériques

interface GenericOpts {
  /** dimensions du corps (x, y, z), en mètres */
  bus: [number, number, number]
  foil: 'gold' | 'silver' | 'white' | 'black'
  /** une aile (côté −X) ou deux */
  wings: 1 | 2
  panels: number
  pw: number
  pd: number
  /** instruments sur la face nadir */
  nadir?: 'imager' | 'gnss' | 'dish'
  /** perche (magnétomètre) vers −Z */
  boom?: number
}

function generic(o: GenericOpts): () => CraftModel {
  return () => {
    const m = mats()
    const root = new Group()
    const [bx, by, bz] = o.bus
    const foil = { gold: m.gold, silver: m.silver, white: m.white, black: m.black }[o.foil]
    root.add(box(bx, by, bz, foil))
    // dalle zénithale, bande d'isolation et radiateurs argentés sur les faces latérales
    root.add(box(bx * 1.01, by * 0.08, bz * 1.01, m.white, 0, -by / 2, 0))
    root.add(box(bx * 1.015, by * 0.12, bz * 1.015, o.foil === 'gold' ? m.black : m.gold, 0, by * 0.18, 0))
    for (const s of [1, -1]) root.add(box(0.03, by * 0.7, bz * 0.78, m.silver, s * (bx / 2 + 0.016), -by * 0.05, 0))
    if (o.nadir === 'imager') {
      root.add(box(bx * 0.55, by * 0.35, bz * 0.45, m.black, 0, by * 0.62, bz * 0.12))
      root.add(mesh(new CylinderGeometry(bx * 0.12, bx * 0.12, by * 0.1, 16), m.dark, 0, by * 0.84, bz * 0.12))
    } else if (o.nadir === 'gnss') {
      root.add(box(bx * 0.8, 0.1, bz * 0.7, m.white, 0, by / 2 + 0.05, 0))
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) root.add(mesh(new CylinderGeometry(0.07, 0.07, 0.35, 8), m.white, i * bx * 0.22, by / 2 + 0.25, j * bz * 0.2))
    } else if (o.nadir === 'dish') {
      const d = dish(Math.min(bx, bz) * 0.4, 0.15, true)
      d.position.y = by / 2
      root.add(d)
    }
    if (o.boom) root.add(rod(v(0, -by * 0.3, -bz / 2), v(0, -by * 0.3, -bz / 2 - o.boom), 0.03, m.metal, 4))
    const wings: Group[] = []
    const sides: (1 | -1)[] = o.wings === 2 ? [1, -1] : [-1]
    for (const s of sides) {
      const w = wing(s, o.panels, o.pw, o.pd, bx / 2)
      wings.push(w)
      root.add(w)
    }
    const tip = bx / 2 + 0.6 + o.panels * (o.pw + 0.06)
    return { root, radius: Math.hypot(tip, bz / 2, by / 2), pointing: 'earth', spin: 0, wings, until: [] }
  }
}

const BUILDERS: Record<string, () => CraftModel> = {
  iss,
  tiangong,
  hubble,
  chandra,
  tess,
  terra: generic({ bus: [3.5, 3.5, 6.8], foil: 'silver', wings: 1, panels: 2, pw: 3.2, pd: 4.5, nadir: 'imager' }),
  landsat9: generic({ bus: [2.8, 3.0, 4.3], foil: 'gold', wings: 1, panels: 3, pw: 1.6, pd: 2.3, nadir: 'imager' }),
  sentinel2a: generic({ bus: [1.8, 2.4, 3.4], foil: 'black', wings: 1, panels: 3, pw: 1.4, pd: 2.1, nadir: 'imager' }),
  goes19: generic({ bus: [3.9, 3.9, 5.5], foil: 'white', wings: 1, panels: 4, pw: 1.8, pd: 2.5, nadir: 'imager', boom: 8.5 }),
  meteosat12: generic({ bus: [2.8, 3.8, 2.3], foil: 'gold', wings: 1, panels: 3, pw: 2.1, pd: 3.0, nadir: 'imager' }),
  gps3: generic({ bus: [2.4, 2.6, 2.6], foil: 'gold', wings: 2, panels: 3, pw: 1.7, pd: 2.3, nadir: 'gnss' }),
  gsat0101: generic({ bus: [1.2, 1.1, 2.7], foil: 'gold', wings: 2, panels: 2, pw: 2.6, pd: 1.15, nadir: 'gnss' }),
}

export function buildSatelliteModel(id: string): CraftModel | null {
  const b = BUILDERS[id]
  return b ? b() : null
}
