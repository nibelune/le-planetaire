import { Matrix3, Vector3 } from 'three'
import { DEG, OBLIQUITY } from './constants'

// Repères :
//  - EQJ : équateur moyen J2000 (ICRF)
//  - ECL : écliptique moyenne J2000 (x vers le point vernal, z vers le pôle nord écliptique)
//  - Scène three.js : Y vers le haut = pôle nord écliptique → (X, Y, Z) = (x, z, −y)

const cosE = Math.cos(OBLIQUITY)
const sinE = Math.sin(OBLIQUITY)

export function eqjToEcl(x: number, y: number, z: number, out: Vector3): Vector3 {
  return out.set(x, cosE * y + sinE * z, -sinE * y + cosE * z)
}

/** Écliptique → scène (en place). */
export function eclToScene(v: Vector3): Vector3 {
  return v.set(v.x, v.z, -v.y)
}

/** Vecteur unitaire EQJ depuis ascension droite / déclinaison (radians). */
export function raDecToEqj(ra: number, dec: number, out: Vector3): Vector3 {
  const c = Math.cos(dec)
  return out.set(c * Math.cos(ra), c * Math.sin(ra), Math.sin(dec))
}

/** Direction (scène) d'un vecteur EQJ. */
export function eqjToScene(x: number, y: number, z: number, out: Vector3): Vector3 {
  return eclToScene(eqjToEcl(x, y, z, out))
}

function rotX(a: number): Matrix3 {
  const c = Math.cos(a), s = Math.sin(a)
  return new Matrix3().set(1, 0, 0, 0, c, -s, 0, s, c)
}
function rotZ(a: number): Matrix3 {
  const c = Math.cos(a), s = Math.sin(a)
  return new Matrix3().set(c, -s, 0, s, c, 0, 0, 0, 1)
}

const EQJ_TO_ECL = rotX(-OBLIQUITY)
const ECL_TO_SCENE = new Matrix3().set(1, 0, 0, 0, 0, 1, 0, -1, 0)

/**
 * Matrice « plan de référence → scène » pour un plan dont le pôle a les coordonnées (RA, Dec) en degrés (ICRF).
 * Le nœud du plan de référence sur l'équateur ICRF a pour ascension droite RA + 90° (convention JPL).
 */
export function referencePlaneToScene(poleRaDeg: number, poleDecDeg: number): Matrix3 {
  const refToEqj = rotZ((poleRaDeg + 90) * DEG).multiply(rotX((90 - poleDecDeg) * DEG))
  return ECL_TO_SCENE.clone().multiply(EQJ_TO_ECL).multiply(refToEqj)
}

/** Matrice écliptique → scène. */
export function eclipticToScene(): Matrix3 {
  return ECL_TO_SCENE.clone()
}

/** Matrice EQJ → scène. */
export function eqjToSceneMatrix(): Matrix3 {
  return ECL_TO_SCENE.clone().multiply(EQJ_TO_ECL)
}
