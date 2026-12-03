import { dateFromJd, DEFAULT_SPEED, jdFromDate, jdNow, SPEEDS } from '../astro/time'
import { BODY_BY_ID, CATALOG } from '../data/catalog'
import type { BodyDef } from '../data/types'
import { normalize } from './format'

/** Lien direct : corps, date (JD) et écoulement du temps désignés par le fragment de l'adresse ; ce qui n'y figure pas est absent. */
export interface DeepLink {
  id: string | null
  jd: number | null
  /** cran de vitesse (SPEEDS) et sens du temps */
  speed: { index: number; direction: 1 | -1 } | null
  /** temps arrêté */
  paused: boolean
}

/** Ce que l'adresse décrit de l'état affiché. */
export interface LinkState {
  id: string | null
  jd: number
  speedIndex: number
  direction: 1 | -1
  playing: boolean
}

/** Écart au présent (jours) au-delà duquel l'adresse porte la date : en deçà, le lien montre le ciel du jour. */
const PRESENT_D = 1

/** Vitesse de l'adresse pour chaque cran de SPEEDS (temps simulé par seconde) ; précédée d'un moins, le temps recule. */
export const SPEED_TOKENS: Record<string, string> = {
  realtime: '1s',
  min: '1min',
  tenmin: '10min',
  hour: '1h',
  sixhours: '6h',
  day: '1d',
  week: '1w',
  month: '1mo',
  year: '1y',
  decade: '10y',
}
/** unités françaises acceptées à la lecture (~1j, ~10ans) */
const UNIT_ALIASES: Record<string, string> = { j: 'd', sem: 'w', mois: 'mo', an: 'y', ans: 'y' }

/** Clé de comparaison des noms : casse, accents, espaces et ponctuation ignorés (« comete-de-halley » = « Comète de Halley »). */
const key = (s: string) => normalize(s).replace(/[^a-z0-9]+/g, '')

/**
 * Corps : son identifiant (moon, io, voyager1), sinon son nom exact en français ou en anglais (lune,
 * comete-de-halley) ; à noms égaux, le corps le plus important. Inconnu : null.
 */
function bodyFromText(raw: string): string | null {
  if (BODY_BY_ID.has(raw.toLowerCase())) return raw.toLowerCase()
  const q = key(raw)
  if (!q) return null
  let best: BodyDef | undefined
  for (const d of CATALOG) {
    if ((key(d.name.fr) === q || key(d.name.en) === q) && (!best || d.priority < best.priority)) best = d
  }
  return best?.id ?? null
}

/** Date en temps universel : AAAA-MM-JJ, éventuellement suivie de THH:MM. Invalide : null. */
function jdFromText(raw: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?Z?$/i.exec(raw)
  if (!m) return null
  const [y, mo, d, h, mi] = [+m[1], +m[2], +m[3], +(m[4] ?? 0), +(m[5] ?? 0)]
  const date = new Date(Date.UTC(y, mo - 1, d, h, mi))
  // 2026-02-30 ou 25:00 débordent sur le jour suivant, et Date.UTC lit les années 0 à 99 comme 1900 à 1999
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d || h > 23 || mi > 59) return null
  return jdFromDate(date)
}

/**
 * Vitesse : 1h, -1d, 10y (ou 1j, 10ans), espaces ignorés ; le moins peut être celui qu'affiche la barre du temps (−).
 * Inconnue : null.
 */
function speedFromText(raw: string): DeepLink['speed'] {
  const text = raw.toLowerCase().replace(/\s+/g, '').replace(/[‒-—−]/g, '-')
  const m = /^([+-]?)(\d+)([a-z]+)$/.exec(text)
  if (!m) return null
  const token = m[2] + (UNIT_ALIASES[m[3]] ?? m[3])
  const index = SPEEDS.findIndex((s) => SPEED_TOKENS[s.key] === token)
  return index < 0 ? null : { index, direction: m[1] === '-' ? -1 : 1 }
}

/**
 * Date de l'adresse, à la minute, tronquée comme l'heure de la barre du temps (on partage la minute affichée) ; sans
 * heure à minuit pile (#mars@1979-03-05).
 */
function formatJd(jd: number): string {
  const ms = Math.floor(dateFromJd(jd).getTime() / 60_000) * 60_000
  const iso = new Date(ms).toISOString().slice(0, 16)
  return iso.endsWith('T00:00') ? iso.slice(0, 10) : iso
}

/**
 * decodeURIComponent tolérant : une séquence % invalide (~100%, ou coupée) reste telle quelle, au lieu de faire perdre
 * tout le lien.
 */
function decode(s: string): string {
  return s.replace(/(?:%[0-9a-f]{2})+/gi, (seq) => {
    try {
      return decodeURIComponent(seq)
    } catch {
      return seq
    }
  })
}

/**
 * Lien direct du fragment de l'adresse : #mars, #lune, #voyager1@1979-03-05, #@1969-07-21T02:56, et l'écoulement du
 * temps, chaque réglage après un tilde : #mars~1d, #halley@1986-02-09~-1y, #moon@1969-07-21T02:56~pause. Après le
 * corps, date et réglages viennent dans n'importe quel ordre (#mars~1d@2000-01-01) ; ce qui est illisible est ignoré.
 */
export function parseHash(hash = location.hash): DeepLink {
  const link: DeepLink = { id: null, jd: null, speed: null, paused: false }
  const raw = decode(hash.replace(/^#\/?/, '')).trim()
  const body = raw.split(/[@~]/, 1)[0].trim()
  if (body) link.id = bodyFromText(body)
  for (const [, sep, token] of raw.matchAll(/([@~])([^@~]*)/g)) {
    const t = token.trim()
    if (sep === '@') link.jd = jdFromText(t) ?? link.jd
    else if (t.toLowerCase() === 'pause') link.paused = true
    else link.speed = speedFromText(t) ?? link.speed
  }
  return link
}

/**
 * Fragment de l'adresse : corps sélectionné (aucun : vue d'ensemble), date affichée (omise près du présent, sauf temps
 * arrêté : c'est alors l'instant que l'on partage), vitesse du temps (omise au réglage de démarrage) et arrêt.
 */
export function formatHash(s: LinkState, now = jdNow()): string {
  const date = !s.playing || Math.abs(s.jd - now) > PRESENT_D ? `@${formatJd(s.jd)}` : ''
  const speed = s.speedIndex !== DEFAULT_SPEED || s.direction < 0 ? `~${s.direction < 0 ? '-' : ''}${SPEED_TOKENS[SPEEDS[s.speedIndex].key]}` : ''
  const rest = date + speed + (s.playing ? '' : '~pause')
  return s.id || rest ? `#${s.id ?? ''}${rest}` : ''
}

/** État d'une entrée de l'historique écrite par l'application : le fragment qu'elle y a mis. */
interface LinkHistoryState {
  linkHash?: string
}

/**
 * Entrée de l'historique retrouvée telle que l'application l'avait écrite (Précédent, Suivant), et non tapée à la
 * main : une adresse saisie crée une entrée sans état.
 */
export function isWrittenEntry(): boolean {
  return (history.state as LinkHistoryState | null)?.linkHash === location.hash
}

/**
 * L'adresse suit l'état affiché, sans ajouter d'entrée à l'historique ; l'entrée garde le fragment écrit (voir
 * isWrittenEntry). Rend le fragment qu'elle porte ensuite : au-delà de leur limite de réécritures, Safari et Firefox
 * lèvent une exception, et l'adresse reste alors telle quelle.
 */
export function writeHash(s: LinkState): string {
  const hash = formatHash(s)
  const state = history.state as LinkHistoryState | null
  if (location.hash !== hash || state?.linkHash !== hash) {
    try {
      history.replaceState({ ...(typeof state === 'object' ? state : null), linkHash: hash }, '', hash || location.pathname + location.search)
    } catch {
      /* limite de réécritures atteinte : la prochaine écriture rattrapera l'état */
    }
  }
  return location.hash
}
