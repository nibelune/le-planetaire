import { J2000 } from './constants'

export const jdFromDate = (d: Date): number => d.getTime() / 86_400_000 + 2440587.5
/** Arrondi à la milliseconde : `new Date` tronquerait, et une minute ronde reviendrait à XX:59.999. */
export const dateFromJd = (jd: number): Date => new Date(Math.round((jd - 2440587.5) * 86_400_000))
export const jdNow = (): number => jdFromDate(new Date())
/** Jours depuis J2000 (UT), format attendu par astronomy-engine. */
export const utDays = (jd: number): number => jd - J2000

export interface SpeedPreset {
  /** jours simulés par seconde réelle */
  rate: number
  key: string
}

const S = 1 / 86400
/** Crans de vitesse (positifs ; le signe est porté par le sens de lecture). */
export const SPEEDS: SpeedPreset[] = [
  { rate: S, key: 'realtime' },
  { rate: 60 * S, key: 'min' },
  { rate: 600 * S, key: 'tenmin' },
  { rate: 3600 * S, key: 'hour' },
  { rate: 6 * 3600 * S, key: 'sixhours' },
  { rate: 1, key: 'day' },
  { rate: 7, key: 'week' },
  { rate: 30.4375, key: 'month' },
  { rate: 365.25, key: 'year' },
  { rate: 3652.5, key: 'decade' },
]

/** Cran de vitesse au démarrage : 1 h / s. */
export const DEFAULT_SPEED = 3

export class SimClock {
  jd = jdNow()
  speedIndex = DEFAULT_SPEED
  direction: 1 | -1 = 1
  playing = true
  /** Bornes de validité raisonnables pour les éphémérides */
  readonly minJd = jdFromDate(new Date('1800-01-01T00:00:00Z'))
  readonly maxJd = jdFromDate(new Date('2200-01-01T00:00:00Z'))

  get rate(): number {
    return SPEEDS[this.speedIndex].rate * this.direction
  }

  advance(dtSeconds: number): void {
    if (!this.playing) return
    this.jd = Math.min(this.maxJd, Math.max(this.minJd, this.jd + this.rate * dtSeconds))
  }

  setDate(d: Date): void {
    this.jd = Math.min(this.maxJd, Math.max(this.minJd, jdFromDate(d)))
  }
}
