import { dateFromJd, jdFromDate, jdNow } from '../astro/time'
import { BODY_BY_ID, CATALOG } from '../data/catalog'
import type { BodyDef } from '../data/types'
import { normalize } from './format'

/** Lien direct : corps et date (JD) désignés par le fragment de l'adresse, chacun absent s'il n'y figure pas. */
export interface DeepLink {
  id: string | null
  jd: number | null
}

/** Écart au présent (jours) au-delà duquel l'adresse porte la date : en deçà, le lien montre le ciel du jour. */
const PRESENT_D = 1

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

/** Date de l'adresse, à la minute près ; sans heure à minuit pile (#mars@1979-03-05). */
function formatJd(jd: number): string {
  const ms = Math.round(dateFromJd(jd).getTime() / 60_000) * 60_000
  const iso = new Date(ms).toISOString().slice(0, 16)
  return iso.endsWith('T00:00') ? iso.slice(0, 10) : iso
}

/** Lien direct du fragment de l'adresse : #mars, #lune, #voyager1@1979-03-05, #@1969-07-21T02:56. */
export function parseHash(hash = location.hash): DeepLink {
  let raw: string
  try {
    raw = decodeURIComponent(hash.replace(/^#\/?/, '')).trim()
  } catch {
    return { id: null, jd: null }
  }
  const at = raw.lastIndexOf('@')
  const body = at < 0 ? raw : raw.slice(0, at).trim()
  const date = at < 0 ? '' : raw.slice(at + 1).trim()
  return { id: body ? bodyFromText(body) : null, jd: date ? jdFromText(date) : null }
}

/** Fragment de l'adresse pour le corps sélectionné (aucun : vue d'ensemble) et la date affichée (proche du présent : omise). */
export function formatHash(id: string | null, jd: number, now = jdNow()): string {
  const date = Math.abs(jd - now) > PRESENT_D ? `@${formatJd(jd)}` : ''
  return id || date ? `#${id ?? ''}${date}` : ''
}

/** L'adresse suit le corps sélectionné et la date affichée, sans ajouter d'entrée à l'historique. */
export function writeHash(id: string | null, jd: number): void {
  const hash = formatHash(id, jd)
  if (location.hash === hash) return
  history.replaceState(history.state, '', hash || location.pathname + location.search)
}
