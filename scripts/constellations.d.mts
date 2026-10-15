export const FIGURES: { id: string; fr: string; en: string; lines: string[][] }[]
export function buildConstellations(stars: unknown[]): { figures: unknown[]; missing: string[] }
export function writeConstellations(root: string, stars: unknown[]): string[]
