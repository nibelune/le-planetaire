import { reactive, shallowRef } from 'vue'
import { DEFAULT_SPEED } from '../astro/time'
import type { Lang } from '../data/types'
import type { Engine, NoticeKind, Quality } from '../engine/Engine'
import type { Layers } from '../engine/layers'

/** Clé de la langue mémorisée ; celle d'avant le changement de nom de l'application reste lue. */
const LANG_KEY = 'planetaire.lang'
const LEGACY_LANG_KEY = 'solartrek.lang'

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(LANG_KEY) ?? localStorage.getItem(LEGACY_LANG_KEY)
    if (saved === 'fr' || saved === 'en') return saved
  } catch {
    /* stockage indisponible */
  }
  return navigator.language?.toLowerCase().startsWith('fr') ? 'fr' : navigator.language ? 'en' : 'fr'
}

/** État applicatif partagé (UI ↔ moteur). Le moteur lui-même reste hors réactivité. */
export const app = reactive({
  lang: initialLang() as Lang,
  progress: 0,
  introDone: false,
  jd: 0,
  /** incrémenté à l'arrivée des données secondaires (trajectoires, trajets des rovers) : les fiches se recalculent */
  dataVersion: 0,
  playing: true,
  speedIndex: DEFAULT_SPEED,
  direction: 1 as 1 | -1,
  selectedId: null as string | null,
  focusId: 'sun',
  hoveredId: null as string | null,
  scaleMode: 'atlas' as 'atlas' | 'real',
  quality: 'high' as Quality,
  /** luminosité relative de la Voie lactée (0 à 2) */
  milkyWay: 1,
  // au démarrage, une vue dépouillée : ceintures, sondes, héliosphère, constellations et noms des étoiles s'allument à
  // la demande
  layers: {
    orbits: true,
    trails: true,
    labels: true,
    moons: true,
    minorMoons: true,
    belts: false,
    kuiper: false,
    comets: true,
    spacecraft: false,
    dwarfs: true,
    satellites: true,
    satcloud: true,
    landers: true,
    heliosphere: false,
    constellations: false,
    starNames: false,
  } as Layers,
  /** flottes du nuage de satellites (chargé en tâche de fond) et leur affichage */
  fleetList: [] as { id: string; count: number }[],
  fleets: {} as Record<string, boolean>,
  swarmCount: 0,
  /** avis de chargement non bloquants (voir components/Notices.vue) */
  notices: [] as { id: number; kind: NoticeKind }[],
  ui: {
    layersOpen: false,
    /** fiche du corps sélectionné : se ferme et se rouvre sans toucher à la sélection */
    infoOpen: false,
    /** fiche ouverte mais encore invisible : elle attend la fin du vol vers son corps */
    infoPending: false,
    /** message d'accueil (à chaque visite, sauf « Ne plus afficher »), à la fin du travelling d'ouverture */
    welcomeOpen: false,
    /** fenêtre des réglages, de l'aide et des crédits, et son onglet */
    settingsOpen: false,
    settingsTab: 'settings' as 'settings' | 'help' | 'credits',
    searchFocus: 0,
    /** moniteur de performances de three.js (touche P) */
    stats: false,
  },
})

export const engineRef = shallowRef<Engine | null>(null)

export function setLang(l: Lang): void {
  app.lang = l
  document.documentElement.lang = l
  try {
    localStorage.setItem(LANG_KEY, l)
  } catch {
    /* ignoré */
  }
}
