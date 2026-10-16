import { describe, expect, it } from 'vitest'
import { potatoGeometry } from '../src/objects/BodyView'

describe('Formes irrégulières', () => {
  it('donne la même normale aux sommets confondus (méridien d’origine, pôles) : pas de couture d’ombrage', () => {
    for (const [seed, segments] of [
      [65035, 80],
      [7, 24],
    ]) {
      const g = potatoGeometry(seed, segments, 0.22)
      const pos = g.getAttribute('position')
      const nor = g.getAttribute('normal')
      const seen = new Map<string, number>()
      let shared = 0
      for (let i = 0; i < pos.count; i++) {
        const key = [pos.getX(i), pos.getY(i), pos.getZ(i)].map((v) => Math.round(v * 1e4)).join()
        const j = seen.get(key)
        if (j === undefined) {
          seen.set(key, i)
          continue
        }
        shared++
        expect(Math.abs(nor.getX(i) - nor.getX(j)) + Math.abs(nor.getY(i) - nor.getY(j)) + Math.abs(nor.getZ(i) - nor.getZ(j))).toBeLessThan(1e-6)
      }
      // tout le méridien d'origine est doublé, en plus des pôles
      expect(shared).toBeGreaterThanOrEqual(segments / 2 - 1)
    }
  })
})
