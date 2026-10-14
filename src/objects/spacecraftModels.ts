import {
  BoxGeometry,
  CanvasTexture,
  CylinderGeometry,
  DataTexture,
  DoubleSide,
  Group,
  LatheGeometry,
  LinearMipmapLinearFilter,
  Mesh,
  MeshStandardMaterial,
  NoColorSpace,
  Object3D,
  RepeatWrapping,
  RGBAFormat,
  Shape,
  ShapeGeometry,
  SRGBColorSpace,
  TorusGeometry,
  Vector2,
  Vector3,
  type BufferGeometry,
  type Material,
} from 'three'
import { mulberry } from './BodyView'

/**
 * Modèles 3D procéduraux des sondes, construits en mètres à leurs dimensions réelles.
 * Repère du modèle : +Y = axe de l'antenne grand gain (pointée vers la Terre),
 * sauf Parker Solar Probe dont le bouclier thermique (+Y) fait face au Soleil.
 */
export interface CraftModel {
  root: Group
  /** rayon englobant (m) */
  radius: number
  /** orientation de l'axe +Y */
  pointing: 'earth' | 'sun'
  /** rotation propre (rad/s) des sondes stabilisées par rotation */
  spin: number
  /** ailes solaires orientables (rotation autour de X pour faire face au Soleil) */
  wings: Object3D[]
  /** éléments visibles jusqu'à une date (JD), ex. sonde Huygens avant largage */
  until: { obj: Object3D; jd: number }[]
  /** direction de vue préférée à l'arrivée (repère du modèle) */
  view?: Vector3
}

// ------------------------------------------------------------------------------------------ matériaux

/** Carte de normales « feuille d'isolation froissée » (plis aléatoires), générée une fois. */
function foilNormalMap(): DataTexture {
  const N = 256
  const h = new Float32Array(N * N)
  const rnd = mulberry(91)
  for (let k = 0; k < 70; k++) {
    const x0 = rnd() * N
    const y0 = rnd() * N
    const a = rnd() * Math.PI
    const nx = -Math.sin(a)
    const ny = Math.cos(a)
    const w = 2 + rnd() * 9
    const amp = (rnd() - 0.4) * 1.6
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        // distance au pli (répétition périodique pour une texture raccordable)
        let dx = x - x0
        let dy = y - y0
        dx -= Math.round(dx / N) * N
        dy -= Math.round(dy / N) * N
        const d = Math.abs(dx * nx + dy * ny)
        if (d < w) h[y * N + x] += amp * (1 - d / w)
      }
    }
  }
  const data = new Uint8Array(N * N * 4)
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const hx = h[y * N + ((x + 1) % N)] - h[y * N + ((x - 1 + N) % N)]
      const hy = h[((y + 1) % N) * N + x] - h[((y - 1 + N) % N) * N + x]
      const v = new Vector3(-hx, -hy, 1.4).normalize()
      const i = (y * N + x) * 4
      data[i] = (v.x * 0.5 + 0.5) * 255
      data[i + 1] = (v.y * 0.5 + 0.5) * 255
      data[i + 2] = (v.z * 0.5 + 0.5) * 255
      data[i + 3] = 255
    }
  }
  const t = new DataTexture(data, N, N, RGBAFormat)
  t.wrapS = t.wrapT = RepeatWrapping
  t.colorSpace = NoColorSpace
  t.generateMipmaps = true
  t.minFilter = LinearMipmapLinearFilter
  t.needsUpdate = true
  return t
}

/** Texture de cellules photovoltaïques (bleu nuit, quadrillage argenté). */
function solarCellTexture(): CanvasTexture {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')!
  g.fillStyle = '#b8c0cc'
  g.fillRect(0, 0, 256, 256)
  const n = 8
  const s = 256 / n
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const grad = g.createLinearGradient(i * s, j * s, (i + 1) * s, (j + 1) * s)
      grad.addColorStop(0, '#1b2a66')
      grad.addColorStop(1, '#0d1638')
      g.fillStyle = grad
      g.fillRect(i * s + 1.5, j * s + 1.5, s - 3, s - 3)
      g.strokeStyle = 'rgba(190,200,220,0.25)'
      g.lineWidth = 0.6
      for (let k = 1; k < 4; k++) {
        g.beginPath()
        g.moveTo(i * s + 2, j * s + (k * s) / 4)
        g.lineTo((i + 1) * s - 2, j * s + (k * s) / 4)
        g.stroke()
      }
    }
  }
  const t = new CanvasTexture(c)
  t.wrapS = t.wrapT = RepeatWrapping
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 8
  return t
}

interface Mats {
  gold: MeshStandardMaterial
  silver: MeshStandardMaterial
  black: MeshStandardMaterial
  white: MeshStandardMaterial
  dish: MeshStandardMaterial
  metal: MeshStandardMaterial
  dark: MeshStandardMaterial
  cells: MeshStandardMaterial
  panelBack: MeshStandardMaterial
  shield: MeshStandardMaterial
  mesh: MeshStandardMaterial
}

let shared: Mats | null = null
export function mats(): Mats {
  if (shared) return shared
  const foil = foilNormalMap()
  const foilMat = (color: string, roughness: number, metalness: number) =>
    new MeshStandardMaterial({ color, roughness, metalness, normalMap: foil, normalScale: new Vector2(1.1, 1.1) })
  const cellsTex = solarCellTexture()
  shared = {
    gold: foilMat('#e0a94a', 0.36, 1.0),
    silver: foilMat('#c9ced6', 0.3, 1.0),
    black: foilMat('#202024', 0.5, 0.35),
    white: new MeshStandardMaterial({ color: '#d4d1ca', roughness: 0.62, metalness: 0 }),
    dish: new MeshStandardMaterial({ color: '#d9d6cf', roughness: 0.5, metalness: 0, side: DoubleSide }),
    metal: new MeshStandardMaterial({ color: '#9aa0a8', roughness: 0.35, metalness: 0.85 }),
    dark: new MeshStandardMaterial({ color: '#3b3d42', roughness: 0.5, metalness: 0.6 }),
    cells: new MeshStandardMaterial({ map: cellsTex, roughness: 0.22, metalness: 0.4 }),
    panelBack: new MeshStandardMaterial({ color: '#8e949c', roughness: 0.7, metalness: 0.3 }),
    shield: new MeshStandardMaterial({ color: '#dfddd7', roughness: 0.85, metalness: 0 }),
    mesh: new MeshStandardMaterial({ color: '#d8a24a', roughness: 0.4, metalness: 1, transparent: true, opacity: 0.55, side: DoubleSide }),
  }
  return shared
}

// ------------------------------------------------------------------------------------------ pièces

const Y = new Vector3(0, 1, 0)

export function mesh(geo: BufferGeometry, mat: Material | Material[], x = 0, y = 0, z = 0): Mesh {
  const m = new Mesh(geo, mat)
  m.position.set(x, y, z)
  return m
}

/** Prisme ou cylindre d'axe Y. */
export function prism(r: number, h: number, sides: number, mat: Material, y = 0): Mesh {
  return mesh(new CylinderGeometry(r, r, h, sides), mat, 0, y, 0)
}

/** Tige ou poutre entre deux points. */
export function rod(a: Vector3, b: Vector3, r: number, mat: Material, sides = 8): Mesh {
  const d = new Vector3().subVectors(b, a)
  const m = new Mesh(new CylinderGeometry(r, r, d.length(), sides), mat)
  m.position.copy(a).addScaledVector(d, 0.5)
  m.quaternion.setFromUnitVectors(Y, d.normalize())
  return m
}

/** Antenne parabolique (concave vers +Y, sommet à y = 0) avec réflecteur secondaire. */
export function dish(R: number, depth: number, withFeed = true, mat?: Material): Group {
  const m = mats()
  const g = new Group()
  const pts: Vector2[] = []
  for (let i = 0; i <= 24; i++) {
    const r = (R * i) / 24
    pts.push(new Vector2(Math.max(r, 1e-3), depth * (r / R) ** 2))
  }
  g.add(new Mesh(new LatheGeometry(pts, 64), mat ?? m.dish))
  const rim = new Mesh(new TorusGeometry(R, R * 0.012, 6, 64), m.white)
  rim.rotation.x = Math.PI / 2
  rim.position.y = depth
  g.add(rim)
  if (withFeed) {
    const focus = (R * R) / (4 * depth)
    const fy = Math.min(focus, depth + R * 0.55)
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2
      g.add(rod(new Vector3(Math.cos(a) * R * 0.92, depth * 0.85, Math.sin(a) * R * 0.92), new Vector3(0, fy, 0), R * 0.012, m.metal, 5))
    }
    g.add(mesh(new CylinderGeometry(R * 0.11, R * 0.05, R * 0.12, 16), m.white, 0, fy, 0))
  }
  return g
}

/** Générateur thermoélectrique à radio-isotope (cylindre à ailettes) d'axe donné. */
function rtg(at: Vector3, dir: Vector3, length: number, r: number): Group {
  const m = mats()
  const g = new Group()
  g.add(new Mesh(new CylinderGeometry(r, r, length, 12), m.dark))
  for (let k = 0; k < 8; k++) {
    const fin = new Mesh(new BoxGeometry(r * 1.9, length * 0.96, r * 0.08), m.dark)
    fin.rotation.y = (k / 8) * Math.PI
    g.add(fin)
  }
  g.position.copy(at)
  g.quaternion.setFromUnitVectors(Y, dir.clone().normalize())
  return g
}

/** Panneau solaire plat (cellules vers +Y). */
export function panel(w: number, d: number, x = 0, y = 0, z = 0): Mesh {
  const m = mats()
  const geo = new BoxGeometry(w, 0.05, d)
  const p = new Mesh(geo, [m.panelBack, m.panelBack, m.cells, m.panelBack, m.panelBack, m.panelBack])
  p.position.set(x, y, z)
  // répétition des cellules proportionnelle à la taille
  const uv = geo.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (w / 1.2), uv.getY(i) * (d / 1.2))
  return p
}

export function box(w: number, h: number, d: number, mat: Material, x = 0, y = 0, z = 0): Mesh {
  return mesh(new BoxGeometry(w, h, d), mat, x, y, z)
}

export const v = (x: number, y: number, z: number) => new Vector3(x, y, z)

// ------------------------------------------------------------------------------------------ sondes

function voyager(): CraftModel {
  const m = mats()
  const root = new Group()
  root.add(prism(0.89, 0.47, 10, m.black, -0.1))
  root.add(prism(0.9, 0.06, 10, m.gold, 0.15))
  const d = dish(1.83, 0.42)
  d.position.y = 0.2
  root.add(d)
  // perche des trois RTG
  root.add(rod(v(-0.8, -0.1, 0), v(-3.0, -0.35, 0), 0.04, m.metal))
  for (let k = 0; k < 3; k++) root.add(rtg(v(-1.9 - k * 0.55, -0.27 - k * 0.03, 0), v(-1, -0.1, 0), 0.5, 0.2))
  // perche scientifique et plate-forme d'imagerie
  root.add(rod(v(0.8, 0, 0), v(2.6, 0.2, 0), 0.05, m.metal))
  root.add(box(0.55, 0.45, 0.6, m.black, 2.8, 0.25, 0))
  root.add(mesh(new CylinderGeometry(0.09, 0.09, 0.5, 12), m.white, 2.95, 0.3, 0.22).rotateZ(Math.PI / 2))
  // magnétomètre (13 m) et antennes d'ondes de plasma
  root.add(rod(v(0, -0.2, 0.85), v(0.4, -0.6, 13.0), 0.025, m.metal, 4))
  root.add(rod(v(0.2, -0.3, -0.7), v(5.0, -7.5, -3.5), 0.012, m.metal, 4))
  root.add(rod(v(-0.2, -0.3, -0.7), v(-5.0, -7.5, -3.5), 0.012, m.metal, 4))
  return { root, radius: 13.5, pointing: 'earth', spin: 0, wings: [], until: [] }
}

function pioneer(): CraftModel {
  const m = mats()
  const root = new Group()
  const d = dish(1.37, 0.32)
  root.add(d)
  root.add(prism(0.7, 0.36, 6, m.gold, -0.25))
  root.add(box(0.5, 0.3, 0.5, m.gold, 0.55, -0.3, 0))
  // deux perches de RTG et la perche du magnétomètre (120° d'écart)
  for (const a of [Math.PI / 3, -Math.PI / 3]) {
    const dir = v(Math.cos(a + Math.PI), -0.05, Math.sin(a + Math.PI))
    const tip = dir.clone().multiplyScalar(3.0).setY(-0.35)
    root.add(rod(v(0, -0.3, 0), tip, 0.03, m.metal))
    root.add(rtg(tip.clone().addScaledVector(dir, -0.35), dir, 0.55, 0.17))
    root.add(rtg(tip.clone().addScaledVector(dir, 0.25), dir, 0.55, 0.17))
  }
  root.add(rod(v(0.6, -0.3, 0), v(6.6, -0.4, 0), 0.02, m.metal, 4))
  return { root, radius: 6.8, pointing: 'earth', spin: (4.8 * 2 * Math.PI) / 60, wings: [], until: [] }
}

function galileo(): CraftModel {
  const m = mats()
  const root = new Group()
  // antenne parapluie déployée (maille dorée sur nervures)
  const umbrella = new Group()
  const R = 2.4
  const pts: Vector2[] = []
  for (let i = 0; i <= 20; i++) pts.push(new Vector2(Math.max((R * i) / 20, 1e-3), 0.55 * (i / 20) ** 2))
  umbrella.add(new Mesh(new LatheGeometry(pts, 18), m.mesh))
  for (let k = 0; k < 18; k++) {
    const a = (k / 18) * Math.PI * 2
    umbrella.add(rod(v(0, 0, 0), v(Math.cos(a) * R, 0.55, Math.sin(a) * R), 0.012, m.metal, 4))
  }
  umbrella.add(rod(v(0, 0, 0), v(0, 1.3, 0), 0.03, m.metal))
  umbrella.position.y = 0.9
  root.add(umbrella)
  root.add(prism(1.0, 1.2, 10, m.gold, 0.2))
  root.add(prism(0.65, 0.9, 12, m.black, -0.85))
  root.add(box(0.5, 0.4, 0.5, m.black, 0.7, -1.2, 0))
  // RTG sur deux perches opposées, magnétomètre (11 m)
  for (const s of [1, -1]) {
    root.add(rod(v(s * 0.9, 0.1, 0), v(s * 4.6, -0.7, 0), 0.04, m.metal))
    root.add(rtg(v(s * 4.8, -0.75, 0), v(s, -0.15, 0), 1.1, 0.23))
  }
  root.add(rod(v(0, 0.4, 0.95), v(0, 0.8, 11.0), 0.03, m.metal, 4))
  // sonde atmosphérique (larguée le 13 juillet 1995)
  const probe = new Mesh(new CylinderGeometry(0.2, 0.63, 0.5, 24), m.gold)
  probe.position.y = -1.55
  root.add(probe)
  return { root, radius: 11.2, pointing: 'earth', spin: (3 * 2 * Math.PI) / 60, wings: [], until: [{ obj: probe, jd: 2449911.5 }] }
}

function cassini(): CraftModel {
  const m = mats()
  const root = new Group()
  const d = dish(2.0, 0.5)
  d.position.y = 0.55
  root.add(d)
  root.add(prism(0.95, 0.8, 10, m.black, 0.1))
  root.add(prism(1.25, 3.6, 16, m.gold, -2.1))
  root.add(prism(0.95, 0.7, 12, m.black, -4.25))
  // tuyères des moteurs principaux
  for (const s of [1, -1]) root.add(mesh(new CylinderGeometry(0.12, 0.38, 0.75, 20, 1, true), m.dark, s * 0.45, -4.95, 0))
  // trois RTG inclinés vers l'extérieur
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + 0.6
    const dir = v(Math.cos(a), -0.5, Math.sin(a))
    root.add(rtg(v(Math.cos(a) * 1.2, -4.4, Math.sin(a) * 1.2), dir, 1.1, 0.21))
  }
  // palettes d'instruments et magnétomètre (11 m)
  root.add(box(1.0, 1.0, 0.6, m.black, 0, -0.4, 1.2))
  root.add(box(0.7, 0.5, 0.5, m.silver, -0.9, -0.2, -0.9))
  root.add(rod(v(-1.0, -0.6, 0), v(-11.0, -0.4, 0), 0.04, m.metal, 4))
  // sonde Huygens (larguée le 25 décembre 2004)
  const huygens = new Group()
  huygens.add(new Mesh(new CylinderGeometry(0.35, 1.35, 0.45, 32), m.white))
  huygens.add(mesh(new CylinderGeometry(1.36, 1.36, 0.06, 32), m.gold, 0, -0.25, 0))
  huygens.position.set(1.65, -2.4, 0)
  huygens.rotation.z = -Math.PI / 2
  root.add(huygens)
  return { root, radius: 11.2, pointing: 'earth', spin: 0, wings: [], until: [{ obj: huygens, jd: 2453364.5 }] }
}

function newHorizons(): CraftModel {
  const m = mats()
  const root = new Group()
  const bus = prism(1.25, 0.7, 3, m.gold, 0)
  root.add(bus)
  const d = dish(1.05, 0.28)
  d.position.y = 0.36
  root.add(d)
  root.add(rod(v(1.15, 0, 0), v(1.5, 0, 0), 0.05, m.metal))
  root.add(rtg(v(2.05, 0, 0), v(1, 0, 0), 1.1, 0.21))
  root.add(box(0.35, 0.3, 0.3, m.black, -0.5, 0.1, 0.75))
  root.add(box(0.3, 0.25, 0.25, m.silver, -0.4, -0.1, -0.8))
  return { root, radius: 2.7, pointing: 'earth', spin: 0, wings: [], until: [] }
}

function juno(): CraftModel {
  const m = mats()
  const root = new Group()
  root.add(prism(1.75, 1.9, 6, m.black, -0.4))
  root.add(prism(1.78, 0.08, 6, m.gold, 0.55))
  root.add(box(1.0, 0.6, 1.0, m.silver, 0, 0.9, 0))
  const d = dish(1.25, 0.32)
  d.position.y = 1.2
  root.add(d)
  // trois ailes solaires à 120° (l'une porte la perche du magnétomètre)
  for (let k = 0; k < 3; k++) {
    const wing = new Group()
    const n = k === 0 ? 3 : 4
    for (let i = 0; i < n; i++) wing.add(panel(2.05, 2.65, 1.85 + 1.03 + i * 2.1, 0, 0))
    wing.add(rod(v(1.5, 0, 0), v(1.85, 0, 0), 0.06, m.metal))
    if (k === 0) {
      wing.add(box(1.6, 0.3, 0.6, m.silver, 1.85 + 3 * 2.1 + 0.85, 0, 0))
      wing.add(box(0.25, 0.25, 0.25, m.gold, 1.85 + 3 * 2.1 + 1.75, 0, 0))
    }
    wing.rotation.y = (k / 3) * Math.PI * 2
    wing.position.y = -0.3
    root.add(wing)
  }
  return { root, radius: 10.8, pointing: 'earth', spin: (2 * 2 * Math.PI) / 60, wings: [], until: [] }
}

function parker(): CraftModel {
  const m = mats()
  const root = new Group()
  // bouclier thermique (face blanche vers le Soleil, +Y)
  root.add(mesh(new CylinderGeometry(1.15, 1.15, 0.115, 6), [m.dark, m.shield, m.dark], 0, 0, 0))
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2
    root.add(rod(v(Math.cos(a) * 0.9, -0.06, Math.sin(a) * 0.9), v(Math.cos(a) * 0.45, -0.8, Math.sin(a) * 0.45), 0.025, m.metal, 5))
  }
  root.add(prism(0.5, 1.1, 6, m.black, -1.3))
  root.add(prism(0.52, 0.08, 6, m.silver, -0.78))
  // ailes solaires refroidies, repliées dans l'ombre du bouclier
  for (const s of [1, -1]) {
    const wing = panel(0.65, 1.1, 0, 0, 0)
    wing.position.set(s * 0.9, -1.15, 0)
    wing.rotation.z = s * 1.2
    root.add(wing)
  }
  // antennes FIELDS dépassant du bouclier et petite antenne grand gain
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4
    root.add(rod(v(Math.cos(a) * 0.95, -0.1, Math.sin(a) * 0.95), v(Math.cos(a) * 2.9, 0.05, Math.sin(a) * 2.9), 0.012, m.metal, 4))
  }
  const d = dish(0.3, 0.08, false)
  d.position.set(0, -1.9, 0.45)
  d.rotation.x = Math.PI
  root.add(d)
  return { root, radius: 3.0, pointing: 'sun', spin: 0, wings: [], until: [] }
}

/** Aile solaire orientable : rangée de panneaux le long de ±X. */
export function solarWing(side: 1 | -1, panels: { w: number; d: number }[], start: number, cross = false): Group {
  const wing = new Group()
  let x = start
  for (const p of panels) {
    wing.add(panel(p.w, p.d, side * (x + p.w / 2), 0, 0))
    x += p.w + 0.08
  }
  if (cross) {
    // configuration en croix (JUICE) : deux panneaux de part et d'autre du panneau central
    const mid = start + panels[0].w + 0.08 + panels[1].w / 2
    wing.add(panel(panels[1].w, panels[1].d, side * mid, 0, panels[1].d + 0.08))
    wing.add(panel(panels[1].w, panels[1].d, side * mid, 0, -(panels[1].d + 0.08)))
  }
  wing.add(rod(v(side * 1.2, 0, 0), v(side * start, 0, 0), 0.07, mats().metal))
  return wing
}

function juice(): CraftModel {
  const m = mats()
  const root = new Group()
  root.add(box(2.4, 2.6, 2.2, m.gold, 0, -0.3, 0))
  root.add(box(2.42, 0.1, 2.22, m.black, 0, 1.0, 0))
  const d = dish(1.25, 0.3)
  d.position.y = 1.05
  root.add(d)
  const P = { w: 3.4, d: 2.5 }
  const wings = [solarWing(1, [P, P, P], 1.6, true), solarWing(-1, [P, P, P], 1.6, true)]
  for (const w of wings) root.add(w)
  root.add(rod(v(0, 0.2, -1.1), v(0, 0.4, -11.5), 0.04, m.metal, 4))
  root.add(rod(v(-8, 1.2, 0.9), v(8, 1.2, 0.9), 0.02, m.metal, 4))
  return { root, radius: 13.6, pointing: 'earth', spin: 0, wings, until: [] }
}

function clipper(): CraftModel {
  const m = mats()
  const root = new Group()
  root.add(prism(0.85, 3.0, 16, m.gold, -1.2))
  root.add(box(1.5, 0.9, 1.5, m.silver, 0, 0.6, 0))
  const d = dish(1.5, 0.38)
  d.position.y = 1.1
  root.add(d)
  const P = { w: 2.75, d: 4.05 }
  const wings = [solarWing(1, [P, P, P, P, P], 1.0), solarWing(-1, [P, P, P, P, P], 1.0)]
  for (const w of wings) root.add(w)
  root.add(rod(v(0, -0.5, -0.9), v(0, -0.3, -9.4), 0.04, m.metal, 4))
  return { root, radius: 15.3, pointing: 'earth', spin: 0, wings, until: [] }
}

/**
 * Télescope spatial James Webb : bouclier thermique à cinq couches face au Soleil (+Y),
 * miroir primaire de 6,5 m (18 segments hexagonaux dorés) du côté froid, visant +Z.
 */
let kapton: MeshStandardMaterial | null = null
let goldMirror: MeshStandardMaterial | null = null
function jwst(): CraftModel {
  const m = mats()
  kapton ??= new MeshStandardMaterial({ color: '#c6b4da', roughness: 0.4, metalness: 0.8, side: DoubleSide, normalMap: m.silver.normalMap, normalScale: new Vector2(0.5, 0.5) })
  // or sombre et peu brillant : dans l'espace, le miroir reflète surtout le noir du ciel
  goldMirror ??= new MeshStandardMaterial({ color: '#b98a35', roughness: 0.52, metalness: 1 })
  const root = new Group()
  // bouclier : hexagone allongé de 21,2 × 14,2 m, cinq couches espacées
  const shape = new Shape()
  const pts: [number, number][] = [[0, 10.6], [7.1, 4.0], [7.1, -4.0], [0, -10.6], [-7.1, -4.0], [-7.1, 4.0]]
  shape.moveTo(...pts[0])
  for (const p of pts.slice(1)) shape.lineTo(...p)
  shape.closePath()
  for (let k = 0; k < 5; k++) {
    const layer = new Mesh(new ShapeGeometry(shape), kapton)
    layer.rotation.x = -Math.PI / 2
    layer.position.y = -k * 0.24
    layer.scale.setScalar(1 - k * 0.025)
    root.add(layer)
  }
  // module de servitude, côté chaud, avec son aile solaire et son antenne
  root.add(box(2.0, 1.1, 2.0, m.black, 0, 0.75, 0))
  root.add(box(2.02, 0.12, 2.02, m.gold, 0, 0.3, 0))
  root.add(panel(1.5, 5.6, 0, 1.4, -4.4))
  root.add(rod(v(0, 1.2, -1.0), v(0, 1.4, -1.6), 0.05, m.metal))
  const hga = dish(0.3, 0.08, false)
  hga.position.set(1.05, 0.9, 0.6)
  hga.rotation.z = -Math.PI / 2
  root.add(hga)
  // tour de déploiement, instruments (ISIM) et structure arrière du miroir, côté froid
  root.add(box(0.8, 2.6, 0.8, m.metal, 0, -2.3, -2.2))
  root.add(box(2.4, 2.0, 1.4, m.black, 0, -4.4, -2.5))
  // miroir primaire : 18 segments de 1,32 m sur plat, légèrement concave (focale ≈ 7,8 m)
  const mirror = new Group()
  mirror.position.set(0, -4.6, -1.0)
  const R = 0.76
  const focal = new Vector3(0, 0, 15.6)
  for (let q = -2; q <= 2; q++) {
    for (let r = -2; r <= 2; r++) {
      const ring = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r))
      if (ring < 1 || ring > 2) continue
      const x = Math.sqrt(3) * R * 1.012 * (q + r / 2)
      const y = 1.5 * R * 1.012 * r
      const seg = new Mesh(new CylinderGeometry(R, R, 0.07, 6), goldMirror)
      seg.geometry.rotateX(Math.PI / 2)
      seg.position.set(x, y, (x * x + y * y) / (4 * 7.8))
      seg.lookAt(focal)
      mirror.add(seg)
    }
  }
  // miroir secondaire sur son trépied (7,2 m devant le primaire)
  const sec = mesh(new CylinderGeometry(0.37, 0.37, 0.08, 6), goldMirror, 0, 0, 7.2)
  sec.rotation.x = Math.PI / 2
  mirror.add(sec)
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + Math.PI / 2
    mirror.add(rod(v(Math.cos(a) * 3.0, Math.sin(a) * 3.0, 0.4), v(Math.cos(a) * 0.3, Math.sin(a) * 0.3, 7.1), 0.035, m.metal, 5))
  }
  root.add(mirror)
  // vue emblématique : face au miroir, un peu au-dessus, le bouclier en dessous
  return { root, radius: 11, pointing: 'sun', spin: 0, wings: [], until: [], view: v(0.35, -0.5, 0.8) }
}

const BUILDERS: Record<string, () => CraftModel> = {
  voyager1: voyager,
  voyager2: voyager,
  pioneer10: pioneer,
  pioneer11: pioneer,
  galileo,
  cassini,
  newhorizons: newHorizons,
  juno,
  parker,
  juice,
  clipper,
  jwst,
}

export function buildCraftModel(id: string): CraftModel | null {
  const b = BUILDERS[id]
  return b ? b() : null
}
