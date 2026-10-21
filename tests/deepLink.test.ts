import { describe, expect, it } from 'vitest'
import { jdFromDate } from '../src/astro/time'
import { formatHash, parseHash } from '../src/ui/deepLink'

const jd = (iso: string) => jdFromDate(new Date(iso))
const body = (hash: string) => parseHash(hash).id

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
    expect(parseHash('')).toEqual({ id: null, jd: null })
    expect(parseHash('#')).toEqual({ id: null, jd: null })
    expect(body('#vulcain')).toBeNull()
    expect(parseHash('#%E0%A4%A')).toEqual({ id: null, jd: null })
  })

  it('lit une date en temps universel, au jour ou à la minute', () => {
    expect(parseHash('#voyager1@1979-03-05')).toEqual({ id: 'voyager1', jd: jd('1979-03-05T00:00Z') })
    expect(parseHash('#moon@1969-07-21T02:56')).toEqual({ id: 'moon', jd: jd('1969-07-21T02:56Z') })
    expect(parseHash('#@2000-01-01')).toEqual({ id: null, jd: jd('2000-01-01T00:00Z') })
  })

  it('ignore une date invalide, mais garde le corps', () => {
    for (const date of ['2026-02-30', '2026-13-01', '2026-01-01T24:00', '2026-01-01T12:60', '0050-01-01', '1979', 'hier']) {
      expect(parseHash(`#mars@${date}`)).toEqual({ id: 'mars', jd: null })
    }
  })

  it('écrit la date seulement loin du présent, sans heure à minuit pile', () => {
    const now = jd('2026-10-21T12:00Z')
    expect(formatHash('mars', now + 0.5, now)).toBe('#mars')
    expect(formatHash(null, now, now)).toBe('')
    expect(formatHash('voyager1', jd('1979-03-05T00:00Z'), now)).toBe('#voyager1@1979-03-05')
    expect(formatHash('moon', jd('1969-07-21T02:56:20Z'), now)).toBe('#moon@1969-07-21T02:56')
    expect(formatHash(null, jd('2100-06-01T00:00Z'), now)).toBe('#@2100-06-01')
  })

  it('relit ce qu’il écrit', () => {
    const now = jd('2026-10-21T12:00Z')
    const t = jd('1986-02-09T18:30Z')
    expect(parseHash(formatHash('halley', t, now))).toEqual({ id: 'halley', jd: t })
  })
})
