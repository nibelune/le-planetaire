<script setup lang="ts">
import { computed } from 'vue'
import { Quaternion, Vector3 } from 'three'
import { AU_KM, EARTH_EQ_RADIUS_KM, EARTH_RADIUS_KM } from '../astro/constants'
import { COMET_ACTIVE, COMET_WEAK, cometActivity } from '../objects/CometView'
import { meanMotion } from '../astro/kepler'
import { bodyOrientation } from '../astro/ephemeris'
import { CROSSINGS, fitShell, NORTH, shellRadius, type ShellKind } from '../astro/heliosphere'
import { landerEnd, landerState, surfaceVector } from '../astro/surface'
import { dateFromJd, jdFromDate } from '../astro/time'
import { BODY_BY_ID } from '../data/catalog'
import { LANDER_BY_ID } from '../data/landers'
import { tr } from '../i18n'
import { app, engineRef } from '../state/app'
import { category, description } from '../ui/bodyInfo'
import { markdown } from '../ui/markdown'
import { distanceKm, duration, formatDate, lightTime, num, periodDays, sci, sig, temperature } from '../ui/format'
import BodyChildren from './BodyChildren.vue'
import EarthOrbits from './EarthOrbits.vue'
import MarsLanders from './MarsLanders.vue'
import BodyGlyph from './BodyGlyph.vue'
import Icon from './Icon.vue'

const def = computed(() => (app.selectedId ? BODY_BY_ID.get(app.selectedId) ?? null : null))

interface Row {
  k: string
  v: string
  live?: boolean
}

const live = computed(() => {
  // à recalculer quand la date change, et à l'arrivée des trajectoires ou des trajets (temps arrêté compris)
  void app.jd
  void app.dataVersion
  const d = def.value
  const e = engineRef.value
  if (!d || !e) return null
  const n = e.node(d.id)
  if (!n) return null
  // satellites artificiels : altitude et vitesse par rapport à la Terre
  const sat = d.kind === 'satellite'
  return {
    valid: n.valid,
    sun: n.valid && d.kind !== 'star' && !sat ? n.helio.length() : null,
    earth: d.id !== 'earth' && !sat && d.kind !== 'region' ? e.earthDistanceKm(d.id) : null,
    speed: d.kind === 'spacecraft' || d.kind === 'comet' ? speedOf(d.id) : null,
    altitude: sat && n.valid ? n.rel.length() - EARTH_RADIUS_KM : null,
    // comètes : activité selon la distance au Soleil (même loi que le rendu de la chevelure et des queues)
    cometActivity: d.kind === 'comet' && n.valid ? cometActivity(d.activity ?? 1, n.helio.length() / AU_KM) : null,
    orbitalSpeed: sat && n.valid ? n.vel.length() / 86400 : null,
    // engins posés : coordonnées et distance parcourue à la date affichée
    surface: d.kind === 'lander' && n.valid ? landerState(d.id, app.jd) : null,
  }
})

/**
 * Heure solaire locale d'un site (heures de l'astre, 0–24) et hauteur du Soleil (degrés) :
 * longitude du point subsolaire dans le repère du corps, comparée à celle du site.
 */
function solarTime(bodyId: string, lat: number, lon: number): { hours: number; elevation: number } | null {
  const b = engineRef.value?.node(bodyId)
  if (!b) return null
  const q = bodyOrientation(b.def, app.jd, b.rel, new Quaternion()).invert()
  const sun = b.helio.clone().negate().normalize().applyQuaternion(q)
  const lonSun = (Math.atan2(-sun.z, sun.x) * 180) / Math.PI
  const r = b.def.radiusKm
  const normal = surfaceVector(lat, lon, b.def.radii ?? [r, r, r], new Vector3()).normalize()
  const dl = ((((lon - lonSun) % 360) + 540) % 360) - 180
  return { hours: (12 + dl / 15 + 24) % 24, elevation: (Math.asin(Math.max(-1, Math.min(1, normal.dot(sun)))) * 180) / Math.PI }
}

function speedOf(id: string): number | null {
  const e = engineRef.value
  const n = e?.node(id)
  if (!e || !n || !n.valid) return null
  if (n.kind === 'comet') return n.vel.length() / 86400
  const tr0 = e.universe.tracks
  if (!tr0) return null
  const a = n.helio.clone()
  const b = n.helio.clone()
  if (!tr0.position(id, app.jd + 0.05, b) || !tr0.position(id, app.jd - 0.05, a)) return null
  return b.distanceTo(a) / (0.1 * 86400)
}

const rows = computed<Row[]>(() => {
  const d = def.value
  if (!d) return []
  const L = app.lang
  const t = tr.value.data
  const i = d.info
  const out: Row[] = []
  const lv = live.value
  if (d.kind === 'lander') out.push(...landerRows(d.id))
  if (d.kind === 'region') out.push(...regionRows(d.id as ShellKind))
  if (d.kind !== 'spacecraft' && d.kind !== 'satellite' && d.kind !== 'lander' && d.kind !== 'region') {
    const r = d.radii
    const triaxial = r && r[0] !== r[2]
    const oblate = r && r[0] === r[2] && r[0] !== r[1]
    const fmt = (x: number) => num(L, 2 * x, x < 50 ? 1 : 0)
    out.push({
      k: t.diameter,
      v: triaxial
        ? `${[r![0], r![2], r![1]].map(fmt).join(' × ')} km`
        : oblate
          ? `${fmt(r![0])} km · ${L === 'fr' ? 'polaire' : 'polar'} ${fmt(r![1])} km`
          : `${fmt(d.radiusKm)} km${d.radiusEstimated ? ` (${t.estimated})` : ''}`,
    })
  }
  if (i.massKg) out.push({ k: t.mass, v: sci(L, i.massKg, 'kg') })
  if (i.density) out.push({ k: t.density, v: `${num(L, i.density, 2)} g/cm³` })
  if (i.gravity && i.gravity > 0.005) out.push({ k: t.gravity, v: `${sig(L, i.gravity, 3)} m/s²` })
  if (i.escapeKmS && i.escapeKmS > 0.005) out.push({ k: t.escape, v: `${sig(L, i.escapeKmS, 3)} km/s` })
  if (i.rotationH) out.push({ k: t.rotation, v: duration(L, i.rotationH) })
  else if (d.rotation.type === 'synchronous' && i.orbitalPeriodD) out.push({ k: t.rotation, v: `${periodDays(L, i.orbitalPeriodD)} · ${L === 'fr' ? 'synchrone' : 'synchronous'}` })
  if (i.axialTiltDeg !== undefined) out.push({ k: t.tilt, v: `${num(L, i.axialTiltDeg, 2)}°` })
  if (i.orbitalPeriodD) out.push({ k: t.period, v: periodDays(L, i.orbitalPeriodD) })
  if (d.kind === 'satellite' && i.semiMajorKm) {
    const e = i.eccentricity ?? 0
    out.push({ k: t.perigee, v: `${num(L, i.semiMajorKm * (1 - e) - EARTH_EQ_RADIUS_KM, 0)} km` })
    out.push({ k: t.apogee, v: `${num(L, i.semiMajorKm * (1 + e) - EARTH_EQ_RADIUS_KM, 0)} km` })
  } else if (i.semiMajorKm) out.push({ k: t.semiMajor, v: d.kind === 'moon' ? `${num(L, i.semiMajorKm, 0)} km` : distanceKm(L, i.semiMajorKm) })
  if (i.eccentricity !== undefined) out.push({ k: t.eccentricity, v: num(L, i.eccentricity, 4) })
  if (i.inclinationDeg !== undefined) out.push({ k: t.inclination, v: `${num(L, i.inclinationDeg, 2)}°${d.retrograde ? ` · ${t.retrograde}` : ''}` })
  if (d.kind === 'comet' && d.ephem.type === 'kepler') {
    const o = d.ephem.orbit
    out.push({ k: t.perihelion, v: distanceKm(L, o.q) })
    if (o.e < 1) {
      const P = (2 * Math.PI) / meanMotion(o)
      let tp = o.tp
      const k = Math.ceil((app.jd - tp) / P)
      tp += k * P
      out.push({ k: t.nextPerihelion, v: formatDate(L, dateFromJd(tp), false) })
    } else {
      out.push({ k: t.nextPerihelion, v: formatDate(L, dateFromJd(o.tp), false) })
    }
    const act = lv?.cometActivity
    if (act != null) out.push({ k: t.cometState, v: act >= COMET_ACTIVE ? t.cometActive : act >= COMET_WEAK ? t.cometWeak : t.cometAsleep, live: true })
  }
  if (i.tempK) out.push({ k: d.kind === 'star' ? t.surfaceTemp : t.temperature, v: temperature(L, i.tempK) })
  if (i.pressureBar) out.push({ k: t.pressure, v: i.pressureBar < 1e-3 ? sci(L, i.pressureBar, 'bar') : `${sig(L, i.pressureBar, 3)} bar` })
  if (d.moonCount) out.push({ k: t.moons, v: num(L, d.moonCount) })
  if (i.launch) out.push({ k: t.launch, v: formatDate(L, new Date(i.launch + 'T00:00:00Z'), false) })
  if (i.agency) out.push({ k: t.agency, v: i.agency })
  if (lv?.sun) out.push({ k: t.distSun, v: distanceKm(L, lv.sun), live: true })
  if (lv?.earth) {
    out.push({ k: t.distEarth, v: distanceKm(L, lv.earth), live: true })
    if (lv.earth > 2e6) out.push({ k: t.lightTime, v: lightTime(L, lv.earth), live: true })
  }
  if (lv?.speed) out.push({ k: t.speed, v: `${num(L, lv.speed, 1)} km/s`, live: true })
  if (lv?.altitude != null) out.push({ k: t.altitude, v: `${num(L, lv.altitude, 0)} km`, live: true })
  if (lv?.orbitalSpeed) out.push({ k: t.orbitalSpeed, v: `${num(L, lv.orbitalSpeed, 2)} km/s`, live: true })
  if (i.discovery && (i.discovery.year || i.discovery.by)) {
    const y = i.discovery.year === 'Antiquité' ? tr.value.antiquity : i.discovery.year
    out.push({ k: t.discovery, v: [y, i.discovery.by].filter((x) => x && x !== '—').join(' · ') })
  }
  return out
})

/** Fiche d'un engin posé : arrivée, site, position du jour, état de la mission, distance parcourue. */
function landerRows(id: string): Row[] {
  const m = LANDER_BY_ID.get(id)
  if (!m) return []
  const L = app.lang
  const t = tr.value.data
  const out: Row[] = []
  const day = (iso: string) => formatDate(L, new Date(iso.length <= 10 ? `${iso}T00:00:00Z` : iso), false)
  out.push({ k: t.landing, v: day(m.landing) })
  if (m.deploy) out.push({ k: t.onGround, v: day(m.deploy) })
  out.push({ k: t.site, v: m.site[L] })
  const s = live.value?.surface
  if (s) {
    const lat = `${num(L, Math.abs(s.lat), 2)}° ${s.lat >= 0 ? 'N' : 'S'}`
    const lon = `${num(L, ((s.lon % 360) + 360) % 360, 2)}° E`
    out.push({ k: m.approx ? t.approxPosition : t.position, v: `${lat} · ${lon}`, live: !!m.track })
    if (m.role === 'rover' && s.km > 0) out.push({ k: t.driven, v: `${num(L, s.km, s.km < 10 ? 2 : 1)} km`, live: !!m.track })
    const st = solarTime('mars', s.lat, s.lon)
    if (st) {
      const h = Math.floor(st.hours)
      const min = Math.floor((st.hours - h) * 60)
      out.push({ k: t.localTime, v: `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')} · ${st.elevation > 0 ? t.day : t.night}`, live: true })
    }
  }
  const ended = app.jd > landerEnd(m)
  out.push(ended && m.end ? { k: t.lastContact, v: day(m.end) } : { k: t.status, v: t.active, live: true })
  return out
}

/** Fiche d'une frontière de l'héliosphère : distances (modèle ajusté) et traversées des sondes Voyager. */
function regionRows(kind: ShellKind): Row[] {
  const L = app.lang
  const t = tr.value.data
  const m = fitShell(kind)
  const fem = kind === 'heliopause'
  const south = shellRadius(m, NORTH.clone().negate())
  const north = shellRadius(m, NORTH)
  const out: Row[] = [
    { k: t.noseDistance, v: distanceKm(L, m.nose * AU_KM) },
    { k: t.flankDistance, v: `${num(L, Math.min(south, north), 0)} – ${distanceKm(L, Math.max(south, north) * AU_KM)}` },
  ]
  for (const c of CROSSINGS[kind]) {
    const probe = BODY_BY_ID.get(c.probe)?.name[L] ?? c.probe
    out.push({ k: t.crossedBy(probe, fem), v: `${formatDate(L, new Date(c.date + 'T00:00:00Z'), false)} · ${distanceKm(L, c.au * AU_KM)}` })
  }
  out.push({ k: t.lightFromSun, v: lightTime(L, m.nose * AU_KM) })
  return out
}

/** Frontière de l'héliosphère : aller voir chaque sonde la franchir (date réglée, bulle cadrée de profil). */
const crossings = computed(() => {
  const d = def.value
  if (!d || d.kind !== 'region') return []
  const kind = d.id as ShellKind
  return CROSSINGS[kind].map((c) => ({
    key: c.probe,
    jd: jdFromDate(new Date(c.date + 'T12:00:00Z')),
    text: tr.value.regionGo(BODY_BY_ID.get(c.probe)?.name[app.lang] ?? c.probe, formatDate(app.lang, new Date(c.date + 'T00:00:00Z'), false), kind === 'heliopause'),
  }))
})
function goCrossing(jd: number) {
  if (def.value) engineRef.value?.travelTo(def.value.id, jd)
}

const atmosphere = computed(() => {
  const a = def.value?.info.atmosphere
  if (!a) return null
  const total = a.reduce((s, [, p]) => s + p, 0)
  return a.map(([g, p], k) => ({ g, p, w: (p / total) * 100, hue: k }))
})

const desc = computed(() => (def.value ? description(def.value, app.lang) : null))
const descHtml = computed(() => (desc.value ? markdown(desc.value) : ''))
/** carte incomplète (régions jamais observées, hachurées sur le globe) : la note qui l'explique */
const mapNote = computed(() => def.value?.surface.coverage?.note[app.lang] ?? null)
const cat = computed(() => (def.value ? category(def.value, app.lang) : ''))
const parent = computed(() => (def.value?.parent && def.value.parent !== 'sun' ? BODY_BY_ID.get(def.value.parent) : null))
const outOfRange = computed(() => {
  const d = def.value
  if (!live.value || live.value.valid || !d) return null
  if (d.kind === 'satellite') return app.jd < (d.validFrom ?? -Infinity) ? tr.value.notLaunched : tr.value.beyondElements
  if (d.kind === 'lander') return tr.value.notLanded
  return tr.value.outOfRange
})

/** Passage au périhélie à montrer : le dernier, ou le prochain si le dernier précède 1800 (null hors 1800–2200). */
const passage = computed(() => {
  const d = def.value
  const clock = engineRef.value?.clock
  if (!d || d.kind !== 'comet' || d.ephem.type !== 'kepler' || !clock) return null
  const o = d.ephem.orbit
  let jd = o.tp
  let past = jd <= app.jd
  if (o.e < 1) {
    const P = (2 * Math.PI) / meanMotion(o)
    jd = o.tp + Math.floor((app.jd - o.tp) / P) * P
    past = true
    if (jd < clock.minJd) {
      jd += P
      past = false
    }
  }
  if (jd < clock.minJd || jd > clock.maxJd) return null
  return { jd, past, date: formatDate(app.lang, dateFromJd(jd), false) }
})
function goPassage() {
  if (def.value && passage.value) engineRef.value?.travelTo(def.value.id, passage.value.jd)
}

function focus() {
  if (def.value) engineRef.value?.focus(def.value.id)
}
/** Ferme la fiche ; le corps reste sélectionné (seul un clic dans le vide le désélectionne). */
function close() {
  app.ui.infoOpen = false
}
/** Nom de l'astre parent dans « Revenir à … » (« la Terre » en français). */
const parentName = computed(() => (parent.value?.id === 'earth' && app.lang === 'fr' ? 'la Terre' : (parent.value?.name[app.lang] ?? '')))
function goParent() {
  if (parent.value) engineRef.value?.focus(parent.value.id)
}
</script>

<template>
  <Transition name="slide">
    <!-- pendant le vol vers le corps, la fiche est déjà en place (le cadrage lui réserve sa place) mais invisible -->
    <aside
      v-if="def && app.ui.infoOpen"
      :key="def.id"
      class="info glass"
      :class="{ pending: app.ui.infoPending }"
      :data-ui-block="app.ui.infoPending ? undefined : ''"
      data-panel="info"
      :aria-label="def.name[app.lang]"
      :aria-hidden="app.ui.infoPending || undefined"
    >
      <header>
        <div class="eyebrow cat">{{ cat }}</div>
        <h2 class="display title">{{ def.name[app.lang] }}</h2>
        <div v-if="def.designation && def.kind !== 'moon'" class="desig">{{ def.designation }}</div>
        <!-- retour à l'astre parent : une pastille bien visible, qu'on reconnaît comme cliquable -->
        <button v-if="parent" class="parent" :title="tr.backTo(parentName)" @click="goParent">
          <Icon name="chevron" :size="10" class="back" />{{ parent.name[app.lang] }}
        </button>
        <div class="actions">
          <button class="icon-btn" :title="tr.focus" :aria-label="tr.focus" @click="focus"><Icon name="target" :size="17" /></button>
          <button class="icon-btn" :title="tr.close" :aria-label="tr.close" @click="close"><Icon name="close" :size="17" /></button>
        </div>
      </header>

      <div class="scroll content">
        <!-- texte de la fiche, en Markdown restreint (src/ui/markdown.ts : HTML échappé, quelques formes seulement) -->
        <div v-if="descHtml" class="desc display" v-html="descHtml" />
        <p v-if="mapNote" class="map-note"><span class="hatch" aria-hidden="true" />{{ mapNote }}</p>
        <BodyGlyph v-if="def.kind !== 'spacecraft' && def.kind !== 'comet' && def.kind !== 'satellite' && def.kind !== 'lander' && def.kind !== 'region'" class="size" :def="def" />
        <p v-if="outOfRange" class="warn">{{ outOfRange }}</p>
        <button v-if="passage" class="travel" @click="goPassage">
          <Icon name="calendar" :size="15" />{{ passage.past ? tr.cometGo(passage.date) : tr.cometGoNext(passage.date) }}
        </button>
        <div v-if="crossings.length" class="travels">
          <button v-for="c in crossings" :key="c.key" class="travel" @click="goCrossing(c.jd)"><Icon name="calendar" :size="15" />{{ c.text }}</button>
        </div>

        <dl class="grid">
          <div v-for="r in rows" :key="r.k" class="kv">
            <dt>{{ r.k }}</dt>
            <dd :class="{ live: r.live }">{{ r.v }}</dd>
          </div>
        </dl>

        <div v-if="atmosphere" class="atmo">
          <div class="eyebrow">{{ def.kind === 'star' ? tr.data.composition : tr.data.atmosphere }}</div>
          <div class="bar">
            <span v-for="a in atmosphere" :key="a.g" :style="{ width: a.w + '%', '--h': a.hue }" :title="`${a.g} ${a.p} %`" />
          </div>
          <ul class="legend">
            <li v-for="a in atmosphere" :key="a.g"><i :style="{ '--h': a.hue }" />{{ a.g }} <span>{{ num(app.lang, a.p, a.p < 1 ? 2 : 1) }} %</span></li>
          </ul>
        </div>

        <!-- satellites (et, pour la Terre et Mars, satellites artificiels et engins posés) : de quoi les visiter -->
        <!-- Terre : satellites remarquables, nuage des satellites actifs et ses flottes (réglés ici plutôt que dans les calques),
             avant la liste de ses satellites -->
        <EarthOrbits v-if="def.id === 'earth'" />
        <MarsLanders v-else-if="def.id === 'mars'" />
        <BodyChildren :def="def" />
      </div>
    </aside>
  </Transition>
  <!-- fiche fermée, corps toujours sélectionné : de quoi la rouvrir -->
  <Transition name="slide">
    <button v-if="def && !app.ui.infoOpen" class="reopen glass" data-ui-block :title="`${tr.showInfo} (I)`" @click="app.ui.infoOpen = true">
      <Icon name="info" :size="16" />
      <span class="reopen-name">{{ def.name[app.lang] }}</span>
    </button>
  </Transition>
</template>

<style scoped>
/* frontière de l'héliosphère : un bouton par traversée */
.travels {
  display: grid;
  justify-items: start;
  gap: 8px;
  margin: 0 0 16px;
}
.travels .travel {
  margin: 0;
}
/* comète : voyage jusqu'à son passage au périhélie */
.travel {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 16px;
  padding: 7px 13px 7px 11px;
  border-radius: 999px;
  border: 1px solid rgba(216, 182, 115, 0.45);
  font-size: 12.5px;
  color: var(--gold);
  transition: background 0.2s, border-color 0.2s;
}
.travel:hover {
  background: var(--gold-soft);
  border-color: var(--gold);
}
.info {
  position: absolute;
  right: var(--gutter);
  top: 84px;
  bottom: 112px;
  /* un tiers de la largeur de l'écran, sans descendre sous 340 px ni dépasser 720 px (lignes de texte lisibles) */
  width: clamp(340px, 33.333vw, 720px);
  display: flex;
  flex-direction: column;
  /* clip et non hidden : le panneau lui-même ne défile jamais (un focus à l'intérieur ne doit pas le décaler) ;
     seul son contenu défile */
  overflow: clip;
  z-index: 10;
}
header {
  position: relative;
  padding: 20px 22px 14px;
  border-bottom: 1px solid var(--hairline);
}
.cat {
  color: var(--gold);
  opacity: 0.9;
  padding-right: 64px;
  line-height: 1.5;
}
.title {
  margin: 6px 0 0;
  font-size: 31px;
  font-weight: 700;
  line-height: 1.1;
  letter-spacing: -0.005em;
  color: var(--text-1);
}
.desig {
  margin-top: 4px;
  font-size: 11.5px;
  color: var(--text-3);
}
.parent {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  margin-top: 8px;
  padding: 2px 9px 2px 5px;
  border-radius: 999px;
  border: 1px solid var(--hairline-strong);
  background: rgba(255, 255, 255, 0.03);
  font-size: 10px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--text-2);
  transition: color 0.2s, border-color 0.2s, background 0.2s;
}
.parent:hover {
  color: var(--gold);
  border-color: rgba(216, 182, 115, 0.55);
  background: var(--gold-soft);
}
/* flèche vers la gauche : retour */
.parent .back {
  transform: rotate(180deg);
}
.actions {
  position: absolute;
  right: 12px;
  top: 12px;
  display: flex;
  gap: 2px;
}
.icon-btn {
  width: 32px;
  height: 32px;
  display: grid;
  place-items: center;
  border-radius: 8px;
  color: var(--text-2);
  transition: background 0.2s, color 0.2s;
}
.icon-btn:hover {
  background: rgba(255, 255, 255, 0.06);
  color: var(--gold);
}
.content {
  flex: 1;
  overflow-y: auto;
  padding: 18px 22px 24px;
}
.desc {
  font-size: 14.5px;
  line-height: 1.62;
  color: var(--text-2);
  margin: 0 0 18px;
  font-weight: 400;
}
/* carte incomplète : légende des hachures du globe */
.map-note {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  margin: -4px 0 18px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--text-3);
}
.hatch {
  flex: none;
  width: 14px;
  height: 14px;
  margin-top: 2px;
  border-radius: 3px;
  border: 1px solid var(--hairline-strong);
  background: repeating-linear-gradient(-45deg, rgba(255, 255, 255, 0.28) 0 1px, transparent 1px 4px), rgba(255, 255, 255, 0.06);
}
/* comparaison de taille, après le texte */
.size {
  margin-bottom: 18px;
}
/* lettrine sur deux lignes : sommet aligné sur les capitales de la première ligne,
   base sur la ligne de base de la seconde */
/* paragraphes, listes, emphases et liens du Markdown */
.desc :deep(p) {
  margin: 0 0 0.75em;
}
.desc :deep(p:last-child),
.desc :deep(ul:last-child) {
  margin-bottom: 0;
}
.desc :deep(ul) {
  margin: 0 0 0.75em;
  padding-left: 1.1em;
}
.desc :deep(li) {
  margin: 0.15em 0;
}
.desc :deep(li::marker) {
  color: var(--gold);
}
.desc :deep(strong) {
  font-weight: 700;
  color: var(--text-1);
}
.desc :deep(a) {
  color: var(--gold);
  text-decoration: none;
  border-bottom: 1px solid rgba(216, 182, 115, 0.35);
  transition: border-color 0.2s;
}
.desc :deep(a:hover) {
  border-bottom-color: var(--gold);
}
/* lettrine : première lettre du premier paragraphe */
.desc :deep(p:first-child)::first-letter {
  -webkit-initial-letter: 2;
  initial-letter: 2;
  font-weight: 800;
  color: var(--gold);
  margin-right: 0.3em;
}
/* repli (Firefox) : hauteur de capitale = interligne + hauteur de capitale du texte
   (Nunito : capitale 0,705 em ; 1,62 × 14,5 px + 0,705 × 14,5 px ≈ 33,7 px → 3,3 em) */
@supports not ((initial-letter: 2) or (-webkit-initial-letter: 2)) {
  .desc :deep(p:first-child)::first-letter {
    float: left;
    font-size: 3.3em;
    line-height: 0.78;
    margin: 0.12em 0.1em 0 0;
  }
}
.warn {
  font-size: 12px;
  color: #e6a98c;
  margin: 0 0 12px;
}
.grid {
  margin: 0;
  border-top: 1px solid var(--hairline);
}
/* chaque ligne est indépendante : intitulé et valeur prennent leur largeur naturelle, la valeur remplit le reste ;
   seule une ligne trop longue pour la fiche se replie (une colonne commune s'alignerait sur l'intitulé le plus
   long et renverrait les valeurs à la ligne) */
.kv {
  display: flex;
  align-items: baseline;
  gap: 12px;
  padding: 8px 0;
  border-bottom: 1px solid var(--hairline);
  font-size: 12px;
}
dt {
  flex: 0 1 auto;
  min-width: 0;
  color: var(--text-3);
}
dd {
  flex: 1 1 auto;
  min-width: 0;
  margin: 0;
  text-align: right;
  color: var(--text-1);
  font-variant-numeric: tabular-nums;
}
dd.live {
  color: #f3dcae;
}
dd.live::before {
  content: '';
  display: inline-block;
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--gold);
  margin-right: 7px;
  vertical-align: 1px;
  animation: pulse 2.4s ease-in-out infinite;
}
@keyframes pulse {
  50% {
    opacity: 0.25;
  }
}
.atmo {
  margin-top: 20px;
}
.bar {
  display: flex;
  height: 6px;
  border-radius: 3px;
  overflow: hidden;
  margin: 10px 0;
  gap: 1px;
}
.bar span,
.legend i {
  background: hsl(calc(38 + var(--h) * 55), calc(55% - var(--h) * 6%), calc(66% - var(--h) * 7%));
}
.legend {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 6px 14px;
  font-size: 11.5px;
  color: var(--text-2);
}
.legend i {
  display: inline-block;
  width: 7px;
  height: 7px;
  border-radius: 2px;
  margin-right: 6px;
}
.legend span {
  color: var(--text-3);
  margin-left: 2px;
}
.reopen {
  position: absolute;
  right: var(--gutter);
  top: 84px;
  display: flex;
  align-items: center;
  gap: 9px;
  max-width: 260px;
  height: 40px;
  padding: 0 16px 0 13px;
  border-radius: 20px;
  color: var(--gold);
  z-index: 10;
  transition: border-color 0.2s, background 0.2s;
}
.reopen:hover {
  border-color: var(--hairline-strong);
  background: var(--glass-strong);
}
.reopen-name {
  font-family: var(--font-display);
  font-size: 14px;
  font-weight: 600;
  letter-spacing: 0.04em;
  color: var(--text-1);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.slide-enter-active,
.slide-leave-active {
  transition: transform 0.55s var(--ease), opacity 0.45s var(--ease);
}
/* en attente de la fin du vol : invisible, puis elle glisse en place comme à son ouverture */
.info {
  transition: transform 0.55s var(--ease), opacity 0.45s var(--ease), visibility 0s;
}
.info.pending {
  visibility: hidden;
  opacity: 0;
  transform: translateX(30px);
  transition: none;
}
.slide-enter-from,
.slide-leave-to {
  transform: translateX(30px);
  opacity: 0;
}
@media (max-width: 720px) {
  .info {
    top: auto;
    left: var(--gutter);
    right: var(--gutter);
    width: auto;
    max-height: 46vh;
    bottom: calc(var(--gutter) + env(safe-area-inset-bottom, 0px) + var(--timebar-h) + 8px);
    background: var(--glass-strong);
  }
  .title {
    font-size: 25px;
  }
  .slide-enter-from,
  .slide-leave-to,
  .info.pending {
    transform: translateY(30px);
  }
  .reopen {
    top: auto;
    bottom: calc(var(--gutter) + env(safe-area-inset-bottom, 0px) + var(--timebar-h) + 8px);
  }
}
/* téléphone à l'horizontale : la fiche prend toute la hauteur à droite (la barre du temps est à gauche), en-tête
   resserré */
@media (orientation: landscape) and (max-height: 500px) {
  .info {
    top: calc(var(--gutter) + env(safe-area-inset-top, 0px));
    bottom: var(--bottom-gap);
    left: auto;
    right: var(--gutter);
    /* jamais jusqu'à la barre du temps, même allongée par une date ou une vitesse longues (largeur mesurée) */
    width: min(var(--info-w), calc(100vw - 3 * var(--gutter) - var(--timebar-w, 430px) - 8px));
    max-height: none;
  }
  header {
    padding: 12px 16px 10px;
  }
  .title {
    font-size: 24px;
  }
  .content {
    padding: 14px 16px 18px;
  }
  .slide-enter-from,
  .slide-leave-to,
  .info.pending {
    transform: translateX(30px);
  }
  /* fiche fermée : la pastille se range en bas à droite, centrée sur la hauteur de la barre du temps, sans jamais
     l'atteindre (nom long abrégé) */
  .reopen {
    top: auto;
    bottom: calc(var(--bottom-gap) + (var(--timebar-h) - 40px) / 2);
    max-width: min(260px, calc(100vw - 2 * var(--gutter) - var(--timebar-w, 430px) - 12px));
  }
}
/* … et, sur un écran trop étroit pour la loger à côté de la barre du temps, elle s'arrête au-dessus */
@media (orientation: landscape) and (max-height: 500px) and (max-width: 779.98px) {
  .info {
    bottom: calc(var(--bottom-gap) + var(--timebar-h) + 8px);
    width: var(--info-w);
  }
}
</style>
