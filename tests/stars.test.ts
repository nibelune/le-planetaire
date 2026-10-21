import fs from 'node:fs'
import { describe, expect, it } from 'vitest'
import { Vector3 } from 'three'
import { eqjToScene, raDecToEqj } from '../src/astro/frames'
import { decodeFaintStars } from '../src/objects/Starfield'

const file = fs.readFileSync('public/data/faint-stars.bin')
const faint = decodeFaintStars(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer)
const yale = (JSON.parse(fs.readFileSync('public/data/stars.json', 'utf8')) as { stars: [number, number, number, number][] }).stars

describe('Étoiles faibles (Hipparcos)', () => {
  const n = faint.mag.length

  it('plus de 70 000 étoiles, de la magnitude 6 à 9, aux teintes plausibles', () => {
    expect(n).toBeGreaterThan(70000)
    let min = Infinity
    let max = -Infinity
    for (const m of faint.mag) {
      min = Math.min(min, m)
      max = Math.max(max, m)
    }
    expect(min).toBeGreaterThanOrEqual(6)
    // magnitude 9,04 arrondie au vingtième : 9,05
    expect(max).toBeLessThan(9.06)
    expect(faint.temp.every((t) => t >= 1500 && t <= 25500)).toBe(true)
  })

  it('directions unitaires', () => {
    let worst = 0
    for (let i = 0; i < n; i++) worst = Math.max(worst, Math.abs(Math.hypot(faint.pos[i * 3], faint.pos[i * 3 + 1], faint.pos[i * 3 + 2]) - 1))
    expect(worst).toBeLessThan(1e-5)
  })

  it('aucune n’est une étoile du Yale Bright Star Catalog (échantillon)', () => {
    const dirs = yale.map(([ra, dec]) => {
      const v = raDecToEqj(ra, dec, new Vector3())
      return eqjToScene(v.x, v.y, v.z, v)
    })
    // le script écarte les étoiles à moins de 2′ ; marge d'une demi-minute d'arc pour la quantification du fichier (≈ 20″)
    let closest = -1
    for (let i = 0; i < n; i += 25) {
      const x = faint.pos[i * 3]
      const y = faint.pos[i * 3 + 1]
      const z = faint.pos[i * 3 + 2]
      for (const d of dirs) closest = Math.max(closest, x * d.x + y * d.y + z * d.z)
    }
    expect(closest).toBeLessThan(Math.cos((1.5 / 60) * (Math.PI / 180)))
  })
})
