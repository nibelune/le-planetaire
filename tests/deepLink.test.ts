import { describe, expect, it } from 'vitest'
import { DEFAULT_SPEED, jdFromDate, SPEEDS } from '../src/astro/time'
import { formatHash, parseHash, SPEED_TOKENS, type LinkState } from '../src/ui/deepLink'

const jd = (iso: string) => jdFromDate(new Date(iso))
const body = (hash: string) => parseHash(hash).id
const none = { id: null, jd: null, speed: null, paused: false }
const now = jd('2026-10-21T12:00Z')
/** état de démarrage (présent, 1 h / s en avant), modifié au besoin */
const state = (s: Partial<LinkState>): LinkState => ({ id: null, jd: now, speedIndex: DEFAULT_SPEED, direction: 1, playing: true, ...s })
const index = (key: string) => SPEEDS.findIndex((s) => s.key === key)

describe('Lien direct', () => {
  it('reconnaît les identifiants, quelle que soit la casse', () => {
    expect(body('#mars')).toBe('mars')
    expect(body('#/voyager1')).toBe('voyager1')
    expect(body('#ISS')).toBe('iss')
  })

  it('reconnaît les noms français et anglais, sans accents ni ponctuation', () => {
    expect(body('#lune')).toBe('moon')
    expect(body('#Europe')).toBe('europa')
    expect(body('#comete-de-halley')).toBe('halley')
    expect(body('#Com%C3%A8te%20de%20Halley')).toBe('halley')
    expect(body('#comete-d-encke')).toBe('encke')
    expect(body('#swift-tuttle')).toBe('swift-tuttle')
  })

  it('ignore un fragment vide, inconnu ou mal encodé', () => {
    expect(parseHash('')).toEqual(none)
    expect(parseHash('#')).toEqual(none)
    expect(body('#vulcain')).toBeNull()
    expect(parseHash('#%E0%A4%A')).toEqual(none)
  })

  it('lit une date en temps universel, au jour ou à la minute', () => {
    expect(parseHash('#voyager1@1979-03-05')).toEqual({ ...none, id: 'voyager1', jd: jd('1979-03-05T00:00Z') })
    expect(parseHash('#moon@1969-07-21T02:56')).toEqual({ ...none, id: 'moon', jd: jd('1969-07-21T02:56Z') })
    expect(parseHash('#@2000-01-01')).toEqual({ ...none, jd: jd('2000-01-01T00:00Z') })
  })

  it('ignore une date invalide, mais garde le corps', () => {
    for (const date of ['2026-02-30', '2026-13-01', '2026-01-01T24:00', '2026-01-01T12:60', '0050-01-01', '1979', 'hier']) {
      expect(parseHash(`#mars@${date}`)).toEqual({ ...none, id: 'mars' })
    }
  })

  it('lit la vitesse et le sens du temps, en unités anglaises ou françaises, et l’arrêt', () => {
    expect(parseHash('#mars~1d')).toEqual({ ...none, id: 'mars', speed: { index: index('day'), direction: 1 } })
    expect(parseHash('#halley@1986-02-09~-1y')).toEqual({ ...none, id: 'halley', jd: jd('1986-02-09T00:00Z'), speed: { index: index('year'), direction: -1 } })
    expect(parseHash('#mars~10ANS').speed).toEqual({ index: index('decade'), direction: 1 })
    expect(parseHash('#mars~1j').speed).toEqual({ index: index('day'), direction: 1 })
    expect(parseHash('#~1s').speed).toEqual({ index: index('realtime'), direction: 1 })
    expect(parseHash('#moon@1969-07-21T02:56~pause')).toEqual({ ...none, id: 'moon', jd: jd('1969-07-21T02:56Z'), paused: true })
    expect(parseHash('#moon~pause~-6h')).toEqual({ ...none, id: 'moon', speed: { index: index('sixhours'), direction: -1 }, paused: true })
  })

  it('lit le moins qu’affiche la barre du temps, et ignore les espaces', () => {
    const back = { index: index('year'), direction: -1 }
    expect(parseHash('#mars~−1an').speed).toEqual(back)
    expect(parseHash('#mars~%E2%88%921an').speed).toEqual(back)
    expect(parseHash('#mars~–1y').speed).toEqual(back)
    expect(parseHash('#mars~-1%20an').speed).toEqual(back)
  })

  it('lit la date et les réglages dans n’importe quel ordre', () => {
    expect(parseHash('#mars~1d@2000-01-01')).toEqual({ ...none, id: 'mars', jd: jd('2000-01-01T00:00Z'), speed: { index: index('day'), direction: 1 } })
    expect(parseHash('#moon~pause@1969-07-21T02:56')).toEqual({ ...none, id: 'moon', jd: jd('1969-07-21T02:56Z'), paused: true })
    expect(parseHash('#~-1y@1986-02-09~pause')).toEqual({ ...none, jd: jd('1986-02-09T00:00Z'), speed: { index: index('year'), direction: -1 }, paused: true })
  })

  it('ignore une vitesse inconnue ou mal encodée, mais garde le reste', () => {
    for (const speed of ['2h', '1x', 'vite', '', '100%', '%E0%A4']) expect(parseHash(`#mars@2000-01-01~${speed}`)).toEqual({ ...none, id: 'mars', jd: jd('2000-01-01T00:00Z') })
    expect(parseHash('#Com%C3%A8te%20de%20Halley~50%~1d').speed).toEqual({ index: index('day'), direction: 1 })
    expect(body('#Com%C3%A8te%20de%20Halley~50%')).toBe('halley')
  })

  it('a une vitesse d’adresse pour chaque cran, toutes différentes', () => {
    const tokens = SPEEDS.map((s) => SPEED_TOKENS[s.key])
    expect(tokens.every(Boolean)).toBe(true)
    expect(new Set(tokens).size).toBe(SPEEDS.length)
  })

  it('écrit la date seulement loin du présent, sans heure à minuit pile', () => {
    expect(formatHash(state({ id: 'mars', jd: now + 0.5 }), now)).toBe('#mars')
    expect(formatHash(state({}), now)).toBe('')
    expect(formatHash(state({ id: 'voyager1', jd: jd('1979-03-05T00:00Z') }), now)).toBe('#voyager1@1979-03-05')
    expect(formatHash(state({ id: 'moon', jd: jd('1969-07-21T02:56:20Z') }), now)).toBe('#moon@1969-07-21T02:56')
    expect(formatHash(state({ jd: jd('2100-06-01T00:00Z') }), now)).toBe('#@2100-06-01')
  })

  it('écrit la vitesse hors du réglage de démarrage, et la date de tout instant arrêté', () => {
    expect(formatHash(state({ id: 'mars', speedIndex: index('day') }), now)).toBe('#mars~1d')
    expect(formatHash(state({ id: 'mars', direction: -1 }), now)).toBe('#mars~-1h')
    expect(formatHash(state({ id: 'mars', jd: now + 0.25, playing: false }), now)).toBe('#mars@2026-10-21T18:00~pause')
    expect(formatHash(state({ jd: jd('1986-02-09T00:00Z'), speedIndex: index('decade'), direction: -1, playing: false }), now)).toBe('#@1986-02-09~-10y~pause')
  })

  it('écrit la minute affichée par la barre du temps, sans l’arrondir', () => {
    expect(formatHash(state({ id: 'moon', jd: jd('1969-07-20T23:59:40Z'), playing: false }), now)).toBe('#moon@1969-07-20T23:59~pause')
    expect(formatHash(state({ id: 'pluto', jd: jd('2015-07-14T11:49:59.9Z'), playing: false }), now)).toBe('#pluto@2015-07-14T11:49~pause')
  })

  it('relit ce qu’il écrit', () => {
    const t = jd('1986-02-09T18:30Z')
    const s = state({ id: 'halley', jd: t, speedIndex: index('month'), direction: -1, playing: false })
    expect(parseHash(formatHash(s, now))).toEqual({ id: 'halley', jd: t, speed: { index: index('month'), direction: -1 }, paused: true })
    // une minute ronde relue puis réécrite ne recule pas (#pluto@2015-07-14T11:49~pause)
    const flyby = '#pluto@2015-07-14T11:49~pause'
    expect(formatHash(state({ id: 'pluto', jd: parseHash(flyby).jd!, playing: false }), now)).toBe(flyby)
    for (let m = 0; m < 1440; m += 7) {
      const hash = `#@2017-08-21T${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}~pause`
      expect(formatHash(state({ jd: parseHash(hash).jd!, playing: false }), now)).toBe(hash.replace('T00:00', ''))
    }
  })
})
