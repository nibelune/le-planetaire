// Constantes physiques et astronomiques (unités : km, jours, radians sauf mention).
export const AU_KM = 149_597_870.7
export const J2000 = 2451545.0
export const DEG = Math.PI / 180
export const TAU = Math.PI * 2
/** Obliquité de l'écliptique J2000 (IAU 2006). */
export const OBLIQUITY = 23.43928 * DEG
/** GM du Soleil en km³/jour². */
export const GM_SUN_KM3_D2 = 1.32712440018e11 * 86400 * 86400
/** Unité de scène en mode « réel » : 1 u = 10⁶ km. */
export const KM_PER_UNIT = 1e6
export const SUN_RADIUS_KM = 695_700
/** Rayon moyen de la Terre. */
export const EARTH_RADIUS_KM = 6_371
/** Rayon équatorial de la Terre (WGS 84) et terme d'aplatissement J2, pour les orbites des satellites. */
export const EARTH_EQ_RADIUS_KM = 6_378.137
export const EARTH_J2 = 1.08262668e-3
