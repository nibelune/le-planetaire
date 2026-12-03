import { AU_KM } from '../astro/constants'
import type { Lang } from '../data/types'
import { DICTS } from '../i18n/dicts'

const SUP: Record<string, string> = { '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' }
const sup = (s: string) => s.replace(/[-0-9]/g, (c) => SUP[c])

const loc = (lang: Lang) => (lang === 'fr' ? 'fr-FR' : 'en-GB')

export function num(lang: Lang, v: number, digits = 0): string {
  return new Intl.NumberFormat(loc(lang), { maximumFractionDigits: digits, minimumFractionDigits: 0 }).format(v)
}

/** Nombre significatif (n chiffres significatifs). */
export function sig(lang: Lang, v: number, n = 3): string {
  if (v === 0) return '0'
  const d = Math.max(0, n - 1 - Math.floor(Math.log10(Math.abs(v))))
  return num(lang, v, Math.min(d, 6))
}

/** Notation scientifique typographique : 5,97 × 10²⁴ */
export function sci(lang: Lang, v: number, unit = ''): string {
  if (!isFinite(v) || v === 0) return '—'
  const e = Math.floor(Math.log10(Math.abs(v)))
  if (e >= -2 && e < 6) return `${sig(lang, v, 3)}${unit ? ' ' + unit : ''}`
  const m = v / Math.pow(10, e)
  return `${num(lang, m, 2)} × 10${sup(String(e))}${unit ? ' ' + unit : ''}`
}

export function distanceKm(lang: Lang, km: number): string {
  const u = DICTS[lang].units
  if (km >= 0.1 * AU_KM) return `${sig(lang, km / AU_KM, 4)} ${u.au}`
  if (km >= 1e6) return `${sig(lang, km / 1e6, 4)} ${u.millionKm}`
  return `${num(lang, km, km < 100 ? 1 : 0)} km`
}

export function duration(lang: Lang, hours: number): string {
  const { units: u, data } = DICTS[lang]
  const a = Math.abs(hours)
  const neg = hours < 0 ? ` (${data.retrograde})` : ''
  if (a < 2) return `${sig(lang, a * 60, 3)} min${neg}`
  if (a < 48) return `${sig(lang, a, 4)} h${neg}`
  const d = a / 24
  if (d < 1000) return `${sig(lang, d, 4)} ${u.days}${neg}`
  return `${sig(lang, d / 365.25, 4)} ${u.years}${neg}`
}

export function periodDays(lang: Lang, days: number): string {
  return duration(lang, days * 24)
}

export function temperature(lang: Lang, k: number): string {
  return `${num(lang, k, 0)} K · ${num(lang, k - 273.15, 0)} °C`
}

/** Temps-lumière : « 8 min 20 s », « 1 h 20 min ». Le total est arrondi avant d'être découpé (jamais « 1 min 60 s »). */
export function lightTime(lang: Lang, km: number): string {
  const s = km / 299792.458
  if (Math.round(s * 10) < 600) return `${num(lang, s, 1)} s`
  const sec = Math.round(s)
  if (sec < 3600) return `${num(lang, Math.floor(sec / 60), 0)} min ${num(lang, sec % 60, 0)} s`
  const min = Math.round(s / 60)
  return `${num(lang, Math.floor(min / 60), 0)} h ${num(lang, min % 60, 0)} min`
}

export function formatDate(lang: Lang, d: Date, withTime = true): string {
  const date = new Intl.DateTimeFormat(loc(lang), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(d)
  if (!withTime) return date
  const time = new Intl.DateTimeFormat(loc(lang), { hour: '2-digit', minute: '2-digit', timeZone: 'UTC', hour12: false }).format(d)
  return `${date} · ${time} UTC`
}

/** Normalise pour la recherche (minuscules, sans diacritiques). */
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/œ/g, 'oe')
    .replace(/[ʻ'’]/g, '')
}
