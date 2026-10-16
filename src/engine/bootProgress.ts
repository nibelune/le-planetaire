import { fetchOk } from '../data/load'

/**
 * Étapes du démarrage affichées sous la barre (textes dans index.html) : code, lancement, création de la scène,
 * puis ce qui se télécharge (cartes des planètes, Voie lactée, Soleil, catalogue d'étoiles), enfin « prêt ».
 */
export type BootStage = 'init' | 'maps' | 'milkyway' | 'sun' | 'stars' | 'ready'

/**
 * Progression du démarrage, en octets : chaque fichier attendu (cartes, catalogue d'étoiles) la fait avancer à mesure
 * que ses données arrivent, et non d'un coup une fois reçu — deux cartes de près d'un mégaoctet pèsent bien plus
 * que les quarante vignettes réunies.
 */
export class BootProgress {
  private expected = new Map<string, number>()
  private received = new Map<string, number>()
  private stages = new Map<string, BootStage>()
  /** progression (0 → 1) à chaque morceau reçu, et l'étape qui retient la barre */
  onChange?: (p: number, stage: BootStage | null) => void

  get value(): number {
    let e = 0
    let r = 0
    for (const [url, n] of this.expected) {
      e += n
      r += this.received.get(url) ?? 0
    }
    return e > 0 ? r / e : 1
  }

  /**
   * Étape à laquelle il reste le plus d'octets à recevoir (fichiers d'une même étape cumulés : les quarante vignettes
   * comptent ensemble face au Soleil) : c'est elle qui fait attendre.
   */
  get stage(): BootStage | null {
    const left = new Map<BootStage, number>()
    for (const [url, n] of this.expected) {
      const stage = this.stages.get(url)
      const rest = n - (this.received.get(url) ?? 0)
      if (stage && rest > 0) left.set(stage, (left.get(stage) ?? 0) + rest)
    }
    let best: BootStage | null = null
    let most = 0
    for (const [stage, n] of left) {
      if (n > most) {
        most = n
        best = stage
      }
    }
    return best
  }

  /**
   * Télécharge un fichier en suivant ses octets. `estimate` (octets) tient lieu de taille tant que l'en-tête
   * Content-Length n'est pas arrivé (ou s'il est absent). Le contenu est rendu sous forme de réponse complète.
   */
  async fetch(url: string, estimate: number, stage: BootStage): Promise<Response> {
    this.stages.set(url, stage)
    this.expected.set(url, estimate)
    this.received.set(url, 0)
    this.emit()
    try {
      const res = await fetchOk(url)
      // réponse compressée : Content-Length compte les octets compressés, le flux rend les octets décodés
      const len = Number(res.headers.get('Content-Length'))
      if (len > 0 && !res.headers.get('Content-Encoding')) this.expected.set(url, len)
      if (!res.body) return new Response(await res.blob())
      const reader = res.body.getReader()
      const chunks: Uint8Array[] = []
      let n = 0
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        chunks.push(value)
        n += value.length
        this.expected.set(url, Math.max(this.expected.get(url) ?? 0, n))
        this.received.set(url, n)
        this.emit()
      }
      return new Response(new Blob(chunks as BlobPart[], { type: res.headers.get('Content-Type') ?? '' }))
    } finally {
      // reçu ou en échec : le fichier ne retient plus la barre
      this.received.set(url, this.expected.get(url) ?? estimate)
      this.emit()
    }
  }

  private emit(): void {
    this.onChange?.(this.value, this.stage)
  }
}
