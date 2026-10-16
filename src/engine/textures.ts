import {
  DataTexture,
  ImageLoader,
  LinearFilter,
  LinearMipmapLinearFilter,
  LoadingManager,
  NoColorSpace,
  RGBAFormat,
  SRGBColorSpace,
  Texture,
  TextureLoader,
  type WebGLRenderer,
} from 'three'
import { fetchOk } from '../data/load'
import type { RingDef } from '../data/types'
import { bootTextureUrl, EAGER_TEXTURES } from './bootAssets'
import type { BootProgress } from './bootProgress'

interface ManifestEntry {
  /** vignette (128 px) chargée au démarrage */
  thumb?: string
  lo?: string
  hi?: string
  credits: string[]
  /** métadonnées propres à la source (ex. orientation du panorama du ciel) */
  sky?: Record<string, unknown>
}

/** Textures non colorimétriques (données). */
const DATA_TEXTURES = new Set(['earth_normal', 'earth_specular', 'earth_clouds', 'saturn_ring'])

/** Niveaux de détail : vignette, carte 2k, haute résolution. */
const THUMB = 0
const LO = 1
const HI = 2

/**
 * Magasin de textures progressif : au démarrage, seules les vignettes (et le ciel, le Soleil) sont chargées
 * — c'est ce que suit la barre de progression ; la carte 2k est demandée à l'approche d'un corps, la haute
 * résolution lorsqu'il est mis au point. Chaque amélioration est notifiée aux matériaux (jamais de régression).
 */
export class TextureStore {
  manifest: Record<string, ManifestEntry> = {}
  readonly manager = new LoadingManager()
  private imageLoader = new ImageLoader()
  private lazyLoader = new TextureLoader()
  private textures = new Map<string, Texture>()
  private level = new Map<string, number>()
  private requested = new Map<string, number>()
  private listeners = new Set<(id: string, tex: Texture) => void>()
  private anisotropy = 8
  /** échec d'un chargement : catalogue des cartes (rendu procédural) ou carte isolée */
  onError?: (kind: 'manifest' | 'texture') => void

  constructor(
    private base: string,
    /** progression en octets du démarrage (barre de chargement) */
    private boot: BootProgress,
  ) {
    this.manager.onError = () => this.onError?.('texture')
  }

  async init(renderer: WebGLRenderer): Promise<void> {
    this.anisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy())
    try {
      this.manifest = (await (await fetchOk(this.base + 'textures/manifest.json')).json()) as Record<string, ManifestEntry>
    } catch {
      this.manifest = {}
      this.onError?.('manifest')
    }
  }

  has(id: string): boolean {
    return !!this.manifest[id]
  }

  credits(): string[] {
    return [...new Set(Object.values(this.manifest).flatMap((e) => e.credits))]
  }

  private configure(id: string, t: Texture): Texture {
    t.colorSpace = DATA_TEXTURES.has(id) ? NoColorSpace : SRGBColorSpace
    t.anisotropy = this.anisotropy
    t.minFilter = LinearMipmapLinearFilter
    t.magFilter = LinearFilter
    t.generateMipmaps = true
    return t
  }

  /** Texture de démarrage (vignette, ou carte 2k pour le ciel et le Soleil), suivie par la barre de progression. */
  get(id: string): Texture | null {
    const cached = this.textures.get(id)
    if (cached) return cached
    const entry = this.manifest[id]
    if (!entry) return null
    const thumb = !EAGER_TEXTURES.has(id) && !!entry.thumb
    const url = bootTextureUrl(id, entry)
    if (!url) return null
    // téléchargée en suivant ses octets (barre de chargement), puis décodée comme le ferait TextureLoader ;
    // le gestionnaire de chargement en est tenu informé (fin du démarrage)
    const full = this.base + url
    const t = new Texture()
    this.manager.itemStart(full)
    const fail = () => {
      this.manager.itemError(full)
      this.manager.itemEnd(full)
    }
    this.boot
      .fetch(full, thumb ? 6e3 : 8e5, id === 'milkyway' ? 'milkyway' : id === 'sun' ? 'sun' : 'maps')
      .then((res) => res.blob())
      .then((blob) => {
        const src = URL.createObjectURL(blob)
        this.imageLoader.load(
          src,
          (image) => {
            URL.revokeObjectURL(src)
            t.image = image
            t.needsUpdate = true
            this.manager.itemEnd(full)
          },
          undefined,
          () => {
            URL.revokeObjectURL(src)
            fail()
          },
        )
      })
      .catch(fail)
    this.configure(id, t)
    this.textures.set(id, t)
    this.level.set(id, thumb ? THUMB : entry.lo ? LO : HI)
    this.requested.set(id, thumb ? THUMB : LO)
    return t
  }

  /** Demande la carte 2k (à l'approche d'un corps). */
  request(id: string): void {
    this.load(id, LO)
  }

  /** Demande la haute résolution (mise au point) ; la carte 2k arrive d'abord si elle manque encore. */
  requestHi(id: string): void {
    this.load(id, LO)
    this.load(id, HI)
  }

  private load(id: string, level: number): void {
    const entry = this.manifest[id]
    const url = level === HI ? entry?.hi : entry?.lo
    if (!url || (this.requested.get(id) ?? -1) >= level) return
    this.requested.set(id, level)
    this.lazyLoader.load(
      this.base + url,
      (tex) => this.upgrade(id, tex, level),
      undefined,
      () => {
        this.requested.set(id, level - 1)
        this.onError?.('texture')
      },
    )
  }

  /** Remplace la texture par une version plus détaillée et prévient les matériaux. */
  private upgrade(id: string, tex: Texture, level: number): void {
    if ((this.level.get(id) ?? -1) >= level) {
      tex.dispose()
      return
    }
    this.configure(id, tex)
    const old = this.textures.get(id)
    this.textures.set(id, tex)
    this.level.set(id, level)
    for (const l of this.listeners) l(id, tex)
    // l'ancienne texture est libérée au prochain cycle (les matériaux ont été mis à jour)
    setTimeout(() => old?.dispose(), 1000)
  }

  /**
   * Petite texture de données hors manifeste (masque de couverture), chargée à la demande, hors barre de chargement ;
   * un échec est silencieux (la carte reste telle quelle).
   */
  loadData(path: string, onLoad: (tex: Texture) => void): void {
    this.lazyLoader.load(this.base + path, (tex) => {
      tex.colorSpace = NoColorSpace
      tex.minFilter = LinearMipmapLinearFilter
      tex.magFilter = LinearFilter
      tex.generateMipmaps = true
      onLoad(tex)
    })
  }

  onUpgrade(fn: (id: string, tex: Texture) => void): () => void {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  /** Libère toutes les textures chargées. */
  dispose(): void {
    for (const t of this.textures.values()) t.dispose()
    this.textures.clear()
    this.listeners.clear()
  }
}

/** Texture radiale 1D des anneaux à partir de bandes (et éventuellement d'une carte existante). */
export function ringTexture(def: RingDef, base: Texture | null): DataTexture | Texture {
  if (base && !def.bands?.length) return base
  const W = 2048
  const data = new Uint8Array(W * 4)
  for (let x = 0; x < W; x++) {
    const r = def.inner + ((x + 0.5) / W) * (def.outer - def.inner)
    let a = 0
    let cr = 0
    let cg = 0
    let cb = 0
    for (const b of def.bands ?? []) {
      // bord adouci proportionnel à la largeur (les anneaux fins restent visibles)
      const half = Math.max((b.r1 - b.r0) / 2, (def.outer - def.inner) / W)
      const c = (b.r0 + b.r1) / 2
      const d = Math.abs(r - c) / half
      if (d > 1.15) continue
      const w = d < 0.85 ? 1 : 1 - (d - 0.85) / 0.3
      const op = b.opacity * w
      cr = cr * (1 - op) + b.color[0] * op
      cg = cg * (1 - op) + b.color[1] * op
      cb = cb * (1 - op) + b.color[2] * op
      a = a + op * (1 - a)
    }
    const norm = a > 0 ? 1 / a : 0
    data[x * 4] = Math.min(255, cr * norm * 255)
    data[x * 4 + 1] = Math.min(255, cg * norm * 255)
    data[x * 4 + 2] = Math.min(255, cb * norm * 255)
    data[x * 4 + 3] = Math.min(255, a * 255)
  }
  const t = new DataTexture(data, W, 1, RGBAFormat)
  t.colorSpace = SRGBColorSpace
  t.magFilter = LinearFilter
  t.minFilter = LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.needsUpdate = true
  return t
}
