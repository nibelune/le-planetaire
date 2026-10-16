import type { PerspectiveCamera } from 'three'
import { Vector3 } from 'three'
import type { Lang } from '../data/types'
import type { StarName } from '../objects/Starfield'
import type { BodyNode } from './BodyNode'

interface LabelEl {
  el: HTMLDivElement
  text: HTMLSpanElement
  /** élément présent dans le rendu (display) */
  displayed: boolean
  /** opacité courante (animée) et visée */
  alpha: number
  target: number
  x: number
  y: number
  lang: Lang | null
  cls: string
  /** centrée sous le disque (grands corps) */
  below: boolean
  /** largeur mesurée (px), 0 = inconnue */
  w: number
}

/** Nom d'une région de l'espace (frontières de l'héliosphère, constellations), à une position de la scène. */
export interface RegionLabel {
  key: string
  text: string
  /** position relative à l'origine flottante */
  pos: Vector3
  opacity: number
  /** style (classe CSS) : « region » par défaut */
  className?: string
  /** ouvre une fiche au clic (par défaut) */
  clickable?: boolean
  /** sur le ciel, à l'infini : masqué derrière les globes, comme les noms d'étoiles */
  sky?: boolean
}

interface Rect {
  x0: number
  y0: number
  x1: number
  y1: number
  /** disque d'un corps : ne gêne que les étiquettes des corps situés derrière lui */
  disk?: BodyNode
}

const _v = new Vector3()
/** constante de temps des fondus (s) */
const FADE_TAU = 0.18

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/**
 * Étiquettes HTML positionnées directement dans la boucle de rendu (sans réactivité Vue).
 * Décluttering glouton par priorité ; toutes les apparitions et disparitions sont fondues,
 * et l'opacité suit la part du corps masquée par un globe plus proche.
 */
export class LabelLayer {
  private labels = new Map<string, LabelEl>()
  private stars = new Map<string, LabelEl>()
  private regions = new Map<string, LabelEl>()
  private reticle: HTMLDivElement
  private hoverRing: HTMLDivElement
  private placed: Rect[] = []
  /** zones cliquables des étiquettes de corps affichées, par ordre de priorité */
  private hits: (Rect & { id: string })[] = []
  private blockers: Rect[] = []
  private blockersAt = 0
  private lastUpdate = performance.now()

  constructor(private root: HTMLElement) {
    this.reticle = document.createElement('div')
    this.reticle.className = 'reticle'
    this.hoverRing = document.createElement('div')
    this.hoverRing.className = 'reticle hover'
    root.append(this.reticle, this.hoverRing)
  }

  private makeLabel(className: string, text: string | null, color?: string): LabelEl {
    const el = document.createElement('div')
    el.className = className
    if (color) {
      const dot = document.createElement('span')
      dot.className = 'dot'
      dot.style.setProperty('--c', color)
      el.append(dot)
    }
    const span = document.createElement('span')
    span.className = 'name'
    if (text) span.textContent = text
    el.append(span)
    el.style.display = 'none'
    el.style.opacity = '0'
    this.root.appendChild(el)
    return { el, text: span, displayed: false, alpha: 0, target: 0, x: NaN, y: NaN, lang: null, cls: '', below: false, w: 0 }
  }

  private labelFor(n: BodyNode): LabelEl {
    let l = this.labels.get(n.id)
    if (!l) {
      l = this.makeLabel(`lbl k-${n.kind}${n.def.major ? '' : ' minor'}`, null, n.def.color)
      l.el.dataset.id = n.id
      this.labels.set(n.id, l)
    }
    return l
  }

  private overlaps(r: Rect): boolean {
    for (const p of this.placed) if (r.x0 < p.x1 && r.x1 > p.x0 && r.y0 < p.y1 && r.y1 > p.y0) return true
    return false
  }

  private place(l: LabelEl, x: number, y: number): void {
    if (!(Math.abs(x - l.x) <= 0.3 && Math.abs(y - l.y) <= 0.3)) {
      // sous un disque, l'ancre est le centre horizontal de l'étiquette (centrage exact par CSS)
      l.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)${l.below ? ' translateX(-50%)' : ''}`
      l.x = x
      l.y = y
    }
  }

  /** Bascule entre étiquette latérale et étiquette centrée sous le disque. */
  private setBelow(l: LabelEl, below: boolean): void {
    if (l.below === below) return
    l.below = below
    l.el.classList.toggle('below', below)
    l.w = 0
    l.x = l.y = NaN
  }

  private show(l: LabelEl, x: number, y: number, cls: string, opacity: number): void {
    // une étiquette qui réapparaît ailleurs ne doit pas glisser depuis son ancienne position
    if (l.alpha < 0.02) l.x = l.y = NaN
    this.place(l, x, y)
    l.target = opacity
    if (cls !== l.cls) {
      l.el.classList.toggle('selected', cls.includes('s'))
      l.el.classList.toggle('hovered', cls.includes('h'))
      l.el.classList.toggle('focus', cls.includes('f'))
      l.cls = cls
    }
  }

  /** Fond l'étiquette (elle garde sa dernière position, ou suit le corps si fournie). */
  private hide(l: LabelEl, x?: number, y?: number): void {
    l.target = 0
    if (x !== undefined && y !== undefined && l.alpha > 0.02) this.place(l, x, y)
  }

  /** Anime les opacités vers leur cible. */
  private animate(dt: number): void {
    const k = 1 - Math.exp(-dt / FADE_TAU)
    const step = (l: LabelEl) => {
      if (l.alpha === l.target && (l.displayed || l.target === 0)) return
      l.alpha += (l.target - l.alpha) * k
      if (Math.abs(l.target - l.alpha) < 0.01) l.alpha = l.target
      if (l.alpha <= 0.005) {
        l.alpha = 0
        if (l.displayed) {
          l.el.style.display = 'none'
          l.displayed = false
        }
        return
      }
      if (!l.displayed) {
        l.el.style.display = ''
        l.displayed = true
      }
      l.el.style.opacity = l.alpha.toFixed(3)
    }
    for (const l of this.labels.values()) step(l)
    for (const l of this.stars.values()) step(l)
    for (const l of this.regions.values()) step(l)
  }

  /** Zones d'interface (panneaux) où aucune étiquette ne doit apparaître. */
  private refreshBlockers(): void {
    const now = performance.now()
    if (now - this.blockersAt < 400) return
    this.blockersAt = now
    const host = this.root.getBoundingClientRect()
    this.blockers = []
    document.querySelectorAll<HTMLElement>('[data-ui-block]').forEach((el) => {
      const r = el.getBoundingClientRect()
      if (r.width < 1 || r.height < 1 || getComputedStyle(el).opacity === '0') return
      this.blockers.push({ x0: r.left - host.left - 4, y0: r.top - host.top - 4, x1: r.right - host.left + 4, y1: r.bottom - host.top + 4 })
    })
  }

  update(
    nodes: BodyNode[],
    lang: Lang,
    enabled: boolean,
    ids: { selected: string | null; hovered: string | null; focus: string },
    starNames: StarName[],
    camera: PerspectiveCamera,
    viewport: { w: number; h: number },
    skyOcclusion: (x: number, y: number) => number = () => 0,
    regions: RegionLabel[] = [],
  ): void {
    const now = performance.now()
    const dt = Math.min(0.1, Math.max(0, (now - this.lastUpdate) / 1000))
    this.lastUpdate = now
    this.refreshBlockers()
    this.placed = [...this.blockers]
    this.hits.length = 0

    const candidates: BodyNode[] = []
    for (const n of nodes) {
      const huge = n.sr > viewport.h * 0.3
      const inFrame = n.sx > -50 && n.sx < viewport.w + 50 && n.sy > -20 && n.sy < viewport.h + 20
      // régions (héliosphère) : nommées à part, sur leur enveloppe ; calque masqué : seul le nom du corps survolé
      // (corps ou orbite) apparaît
      const wanted = enabled || n.id === ids.hovered
      if (n.kind !== 'region' && !huge && n.occlusion < 0.995 && n.onScreen && n.fade > 0.2 && wanted && inFrame) {
        candidates.push(n)
      } else {
        const l = this.labels.get(n.id)
        if (l) this.hide(l)
      }
    }
    candidates.sort((a, b) => {
      const fa = a.id === ids.selected || a.id === ids.hovered ? -10 : 0
      const fb = b.id === ids.selected || b.id === ids.hovered ? -10 : 0
      return fa + a.def.priority - (fb + b.def.priority) || b.sr - a.sr
    })
    // les disques des corps visibles bloquent les étiquettes moins prioritaires
    for (const n of candidates) {
      if (n.sr > 6 && n.occlusion < 0.5) this.placed.push({ x0: n.sx - n.sr, y0: n.sy - n.sr, x1: n.sx + n.sr, y1: n.sy + n.sr, disk: n })
    }
    let shown = 0
    let minorShown = 0
    for (const n of candidates) {
      const isMinor = n.kind === 'moon' && !n.def.major
      const important = n.id === ids.selected || n.id === ids.hovered || n.id === ids.focus
      if (isMinor && (minorShown > 12 || n.def.radiusKm < 8) && !important) {
        const l0 = this.labels.get(n.id)
        if (l0) this.hide(l0)
        continue
      }
      const l = this.labelFor(n)
      if (l.lang !== lang) {
        l.text.textContent = n.def.name[lang]
        l.lang = lang
        l.w = 0
      }
      const big = n.sr > 18
      this.setBelow(l, big)
      // largeur réelle une fois l'étiquette affichée, estimation sinon
      if (!l.w && l.displayed) l.w = l.el.offsetWidth
      const w = l.w || 14 + l.text.textContent!.length * (n.def.priority <= 1 ? 9.4 : 6.8)
      const h = 16
      const x = big ? n.sx : n.sx + Math.max(n.sr, 2) + 4
      const y = big ? n.sy + n.sr + 14 : n.sy - h / 2
      const rect = big ? { x0: x - w / 2 - 2, y0: y - 1, x1: x + w / 2 + 2, y1: y + h } : { x0: x - 2, y0: y - 1, x1: x + w, y1: y + h }
      const underUi = this.blockers.some((p) => rect.x0 < p.x1 && rect.x1 > p.x0 && rect.y0 < p.y1 && rect.y1 > p.y0)
      if (underUi || (!important && (this.overlapsExcept(rect, n) || shown > 140))) {
        this.hide(l, x, y)
        continue
      }
      this.placed.push(rect)
      shown++
      if (isMinor) minorShown++
      const cls = (n.id === ids.selected ? 's' : '') + (n.id === ids.hovered ? 'h' : '') + (n.id === ids.focus ? 'f' : '')
      const opacity = (1 - n.occlusion) * smooth(0.2, 0.6, n.fade)
      // cliquable une fois bien lisible (pas pendant un fondu ni derrière un globe)
      if (opacity >= 0.35 && l.alpha > 0.25) this.hits.push({ id: n.id, x0: rect.x0 - 3, y0: rect.y0 - 3, x1: rect.x1 + 3, y1: rect.y1 + 3 })
      this.show(l, x, y, cls, opacity)
    }

    // noms d'étoiles brillantes (discrets), estompés derrière les globes ;
    // toute étoile absente de la liste (calque « Noms des étoiles » masqué) s'efface
    for (const l of this.stars.values()) l.target = 0
    for (const s of starNames) {
      let l = this.stars.get(s.name)
      _v.copy(s.dir).multiplyScalar(1e6).add(camera.position).project(camera)
      // calque propre (noms des étoiles) : la liste reçue est vide quand il est masqué
      const on = _v.z < 1 && Math.abs(_v.x) < 0.98 && Math.abs(_v.y) < 0.98
      if (!on) {
        if (l) this.hide(l)
        continue
      }
      if (!l) {
        l = this.makeLabel('lbl star', s.name)
        this.stars.set(s.name, l)
      }
      const sx = (_v.x * 0.5 + 0.5) * viewport.w
      const sy = (-_v.y * 0.5 + 0.5) * viewport.h
      const x = sx + 6
      const y = sy - 6
      const rect = { x0: x, y0: y, x1: x + s.name.length * 6 + 4, y1: y + 12 }
      const occ = Math.max(skyOcclusion(sx, sy), skyOcclusion(rect.x1, sy))
      if (occ >= 0.995 || this.overlaps(rect)) {
        this.hide(l, x, y)
        continue
      }
      this.placed.push(rect)
      this.show(l, x, y, '', 1 - occ)
    }

    // régions : frontières de l'héliosphère (nom posé sur le flanc de chaque enveloppe), constellations
    for (const l of this.regions.values()) l.target = 0
    for (const r of regions) {
      let l = this.regions.get(r.key)
      _v.copy(r.pos).project(camera)
      const on = enabled && r.opacity > 0.25 && _v.z < 1 && Math.abs(_v.x) < 0.95 && Math.abs(_v.y) < 0.95
      if (!on) {
        if (l) this.hide(l)
        continue
      }
      if (!l) {
        l = this.makeLabel(`lbl ${r.className ?? 'region'}`, r.text)
        this.regions.set(r.key, l)
      }
      if (l.text.textContent !== r.text) {
        l.text.textContent = r.text
        l.w = 0
      }
      const sx = (_v.x * 0.5 + 0.5) * viewport.w
      const sy = (-_v.y * 0.5 + 0.5) * viewport.h
      if (!l.w && l.displayed) l.w = l.el.offsetWidth
      const w = l.w || r.text.length * 7.5 + 8
      const rect = { x0: sx - w / 2, y0: sy - 8, x1: sx + w / 2, y1: sy + 8 }
      const occ = r.sky ? Math.max(skyOcclusion(rect.x0, sy), skyOcclusion(rect.x1, sy)) : 0
      if (occ >= 0.995 || this.overlaps(rect)) {
        this.hide(l, sx - w / 2, sy - 8)
        continue
      }
      this.placed.push(rect)
      const cls = (r.key === ids.selected ? 's' : '') + (r.key === ids.hovered ? 'h' : '')
      const op = Math.min(1, r.opacity) * (1 - occ)
      // cliquable (fiche de la frontière) une fois lisible
      if (r.clickable !== false && op >= 0.35 && l.alpha > 0.25) this.hits.push({ id: r.key, x0: rect.x0 - 3, y0: rect.y0 - 3, x1: rect.x1 + 3, y1: rect.y1 + 3 })
      this.show(l, sx - w / 2, sy - 8, cls, op)
    }

    this.animate(dt)
    this.placeReticle(this.reticle, nodes.find((n) => n.id === (ids.selected ?? ids.focus)))
    this.placeReticle(this.hoverRing, ids.hovered && ids.hovered !== ids.selected ? nodes.find((n) => n.id === ids.hovered) : undefined)
  }

  /** Corps dont l'étiquette affichée se trouve sous le point (px), sinon null. */
  hit(x: number, y: number): string | null {
    for (const r of this.hits) if (x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1) return r.id
    return null
  }

  private overlapsExcept(r: Rect, n: BodyNode): boolean {
    for (const p of this.placed) {
      // ni son propre disque, ni celui d'un corps situé derrière (une lune devant sa planète reste nommée)
      if (p.disk && (p.disk === n || p.disk.depth > n.depth)) continue
      if (r.x0 < p.x1 && r.x1 > p.x0 && r.y0 < p.y1 && r.y1 > p.y0) return true
    }
    return false
  }

  private placeReticle(el: HTMLDivElement, n: BodyNode | undefined): void {
    if (!n || !n.onScreen || n.occlusion >= 0.995 || n.fade < 0.2 || n.kind === 'star' || n.kind === 'region' || n.sr > 90) {
      el.style.display = 'none'
      return
    }
    const size = Math.max(16, n.sr * 2 + 14)
    el.style.display = ''
    el.style.opacity = (1 - n.occlusion).toFixed(3)
    el.style.width = el.style.height = `${size}px`
    el.style.transform = `translate3d(${(n.sx - size / 2).toFixed(1)}px, ${(n.sy - size / 2).toFixed(1)}px, 0)`
    el.classList.toggle('large', n.sr > 40)
  }
}
