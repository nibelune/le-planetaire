<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { dateFromJd } from '../astro/time'
import { tr } from '../i18n'
import { app, engineRef } from '../state/app'
import { formatDate } from '../ui/format'
import Icon from './Icon.vue'

/**
 * Sélecteur de date de l'atlas (remplace le calendrier natif du navigateur) : jours du mois,
 * choix rapide du mois et de l'année (1800–2199), heure UTC. La date choisie s'applique aussitôt.
 */
const emit = defineEmits<{ close: [] }>()

const MIN_YEAR = 1800
const MAX_YEAR = 2199
const DAY = 86400000

const root = ref<HTMLElement>()
const current = computed(() => (app.jd ? dateFromJd(app.jd) : new Date()))
const view = ref<'days' | 'months' | 'years'>('days')
const viewYear = ref(current.value.getUTCFullYear())
const viewMonth = ref(current.value.getUTCMonth())
/** jour ciblé au clavier (ms UTC, minuit) */
const focusMs = ref(Date.UTC(viewYear.value, viewMonth.value, current.value.getUTCDate()))

const locale = computed(() => (app.lang === 'fr' ? 'fr-FR' : 'en-GB'))
const monthName = (m: number, style: 'long' | 'short') =>
  new Intl.DateTimeFormat(locale.value, { month: style, timeZone: 'UTC' }).format(new Date(Date.UTC(2001, m, 1)))
// semaines commençant le lundi (le 1er janvier 2024 est un lundi)
const weekdays = computed(() =>
  Array.from({ length: 7 }, (_, i) =>
    new Intl.DateTimeFormat(locale.value, { weekday: 'short', timeZone: 'UTC' })
      .format(new Date(Date.UTC(2024, 0, 1 + i)))
      .replace('.', '')
      .slice(0, 2),
  ),
)

interface Cell {
  ms: number
  y: number
  m: number
  d: number
  inMonth: boolean
}
const cells = computed<Cell[]>(() => {
  const y = viewYear.value
  const m = viewMonth.value
  const offset = (new Date(Date.UTC(y, m, 1)).getUTCDay() + 6) % 7
  const out: Cell[] = []
  for (let i = 0; i < 42; i++) {
    const d = new Date(Date.UTC(y, m, 1 - offset + i))
    out.push({ ms: d.getTime(), y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate(), inMonth: d.getUTCMonth() === m })
  }
  // dernière rangée retirée si elle n'appartient qu'au mois suivant
  return out[35].inMonth ? out : out.slice(0, 35)
})
const selectedMs = computed(() => Date.UTC(current.value.getUTCFullYear(), current.value.getUTCMonth(), current.value.getUTCDate()))
const todayMs = (() => {
  const t = new Date()
  return Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate())
})()
const outOfRange = (y: number) => y < MIN_YEAR || y > MAX_YEAR

const yearStart = computed(() => Math.floor(viewYear.value / 20) * 20)
const years = computed(() => Array.from({ length: 20 }, (_, i) => yearStart.value + i))

const title = computed(() =>
  view.value === 'days'
    ? `${monthName(viewMonth.value, 'long')} ${viewYear.value}`
    : view.value === 'months'
      ? String(viewYear.value)
      : `${Math.max(MIN_YEAR, yearStart.value)} – ${Math.min(MAX_YEAR, yearStart.value + 19)}`,
)

// --------------------------------------------------------------------------- application de la date
function apply(ms: number) {
  const e = engineRef.value
  // une date choisie ici remplace celle d'un lien direct dont le temps était suspendu
  e?.releaseTime()
  const clock = e?.clock
  if (!clock) return
  clock.setDate(new Date(ms))
  app.jd = clock.jd
}
function timeOfDay(): number {
  const c = current.value
  return ((c.getUTCHours() * 60 + c.getUTCMinutes()) * 60 + c.getUTCSeconds()) * 1000
}
function pickDay(c: Cell) {
  if (outOfRange(c.y)) return
  apply(c.ms + timeOfDay())
  emit('close')
}
function today() {
  const now = Date.now()
  apply(now)
  const t = new Date(now)
  viewYear.value = t.getUTCFullYear()
  viewMonth.value = t.getUTCMonth()
  view.value = 'days'
}

// --------------------------------------------------------------------------- navigation
function shiftMonth(delta: number) {
  const d = new Date(Date.UTC(viewYear.value, viewMonth.value + delta, 1))
  if (outOfRange(d.getUTCFullYear())) return
  viewYear.value = d.getUTCFullYear()
  viewMonth.value = d.getUTCMonth()
}
function step(dir: 1 | -1) {
  if (view.value === 'days') shiftMonth(dir)
  else if (view.value === 'months') viewYear.value = Math.min(MAX_YEAR, Math.max(MIN_YEAR, viewYear.value + dir))
  else viewYear.value = Math.min(MAX_YEAR, Math.max(MIN_YEAR, viewYear.value + 20 * dir))
}
function zoomOut() {
  if (view.value === 'days') view.value = 'months'
  else if (view.value === 'months') view.value = 'years'
}
function pickMonth(m: number) {
  viewMonth.value = m
  view.value = 'days'
}
function pickYear(y: number) {
  if (outOfRange(y)) return
  viewYear.value = y
  view.value = 'months'
}

// --------------------------------------------------------------------------- heure UTC
const editing = ref<'h' | 'm' | null>(null)
const draft = ref('')
const pad = (n: number) => String(n).padStart(2, '0')
const hours = computed(() => (editing.value === 'h' ? draft.value : pad(current.value.getUTCHours())))
const minutes = computed(() => (editing.value === 'm' ? draft.value : pad(current.value.getUTCMinutes())))
function startEdit(which: 'h' | 'm', ev: FocusEvent) {
  editing.value = which
  draft.value = which === 'h' ? pad(current.value.getUTCHours()) : pad(current.value.getUTCMinutes())
  ;(ev.target as HTMLInputElement).select()
}
/** Heure du jour affiché ; hors bornes (flèches), Date.UTC reporte sur l'heure et le jour voisins (00:30 − 1 h : la veille, 23:30). */
function setTime(h: number, m: number) {
  const c = current.value
  const month = c.getUTCFullYear() * 12 + c.getUTCMonth()
  apply(Date.UTC(c.getUTCFullYear(), c.getUTCMonth(), c.getUTCDate(), h, m))
  // le calendrier suit un passage au mois voisin
  const n = current.value
  if (n.getUTCFullYear() * 12 + n.getUTCMonth() !== month) {
    viewYear.value = n.getUTCFullYear()
    viewMonth.value = n.getUTCMonth()
  }
}
function commit() {
  const which = editing.value
  if (!which) return
  const v = parseInt(draft.value, 10)
  editing.value = null
  if (Number.isNaN(v)) return
  const c = current.value
  if (which === 'h') setTime(Math.min(23, Math.max(0, v)), c.getUTCMinutes())
  else setTime(c.getUTCHours(), Math.min(59, Math.max(0, v)))
}
function nudge(which: 'h' | 'm', delta: number) {
  const c = current.value
  editing.value = null
  if (which === 'h') setTime(c.getUTCHours() + delta, c.getUTCMinutes())
  else setTime(c.getUTCHours(), c.getUTCMinutes() + delta)
}
function onTimeKey(which: 'h' | 'm', ev: KeyboardEvent) {
  if (ev.key === 'ArrowUp' || ev.key === 'ArrowDown') {
    nudge(which, ev.key === 'ArrowUp' ? 1 : -1)
    ev.preventDefault()
  } else if (ev.key === 'Enter') (ev.target as HTMLInputElement).blur()
}

// --------------------------------------------------------------------------- clavier et fermeture
async function focusCell() {
  await nextTick()
  root.value?.querySelector<HTMLButtonElement>(`[data-ms="${focusMs.value}"]`)?.focus()
}
function moveFocus(days: number) {
  const ms = focusMs.value + days * DAY
  const d = new Date(ms)
  if (outOfRange(d.getUTCFullYear())) return
  focusMs.value = ms
  if (d.getUTCMonth() !== viewMonth.value || d.getUTCFullYear() !== viewYear.value) {
    viewYear.value = d.getUTCFullYear()
    viewMonth.value = d.getUTCMonth()
  }
  focusCell()
}
function onKey(ev: KeyboardEvent) {
  // les raccourcis globaux (espace, flèches…) ne doivent pas agir pendant le choix d'une date
  ev.stopPropagation()
  if (ev.key === 'Escape') {
    emit('close')
    return
  }
  if (view.value !== 'days' || (ev.target as HTMLElement).tagName === 'INPUT') return
  const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }
  if (ev.key in moves) {
    moveFocus(moves[ev.key])
    ev.preventDefault()
  } else if (ev.key === 'PageUp' || ev.key === 'PageDown') {
    shiftMonth(ev.key === 'PageUp' ? -1 : 1)
    focusMs.value = Date.UTC(viewYear.value, viewMonth.value, 1)
    focusCell()
    ev.preventDefault()
  }
}
function onDoc(ev: PointerEvent) {
  const t = ev.target as HTMLElement
  if (root.value && !root.value.contains(t) && !t.closest('[data-date-toggle]')) emit('close')
}
onMounted(() => {
  document.addEventListener('pointerdown', onDoc)
  focusCell()
})
onBeforeUnmount(() => document.removeEventListener('pointerdown', onDoc))
</script>

<template>
  <div ref="root" class="picker glass" role="dialog" :aria-label="tr.time.pick" @keydown="onKey">
    <header>
      <button class="nav" :aria-label="tr.time.previous" @click="step(-1)"><Icon name="chevron" :size="14" class="flip" /></button>
      <button class="title display" :class="{ static: view === 'years' }" :disabled="view === 'years'" @click="zoomOut">
        {{ title }}
      </button>
      <button class="nav" :aria-label="tr.time.next" @click="step(1)"><Icon name="chevron" :size="14" /></button>
    </header>

    <div v-if="view === 'days'" class="days">
      <span v-for="w in weekdays" :key="w" class="wd">{{ w }}</span>
      <button
        v-for="c in cells"
        :key="c.ms"
        class="day"
        :class="{ out: !c.inMonth, sel: c.ms === selectedMs, today: c.ms === todayMs }"
        :data-ms="c.ms"
        :tabindex="c.ms === focusMs ? 0 : -1"
        :disabled="outOfRange(c.y)"
        :aria-pressed="c.ms === selectedMs"
        :aria-label="formatDate(app.lang, new Date(c.ms), false)"
        @click="pickDay(c)"
        @focus="focusMs = c.ms"
      >
        {{ c.d }}
      </button>
    </div>

    <div v-else-if="view === 'months'" class="grid months">
      <button v-for="m in 12" :key="m" class="cell" :class="{ sel: m - 1 === current.getUTCMonth() && viewYear === current.getUTCFullYear() }" @click="pickMonth(m - 1)">
        {{ monthName(m - 1, 'short') }}
      </button>
    </div>

    <div v-else class="grid years">
      <button v-for="y in years" :key="y" class="cell" :class="{ sel: y === current.getUTCFullYear() }" :disabled="y < MIN_YEAR || y > MAX_YEAR" @click="pickYear(y)">
        {{ y }}
      </button>
    </div>

    <footer>
      <label class="time">
        <span class="eyebrow">{{ tr.time.hourUtc }}</span>
        <span class="hm">
          <input
            :value="hours"
            inputmode="numeric"
            maxlength="2"
            :aria-label="tr.time.hours"
            @focus="startEdit('h', $event)"
            @input="draft = ($event.target as HTMLInputElement).value"
            @blur="commit"
            @keydown="onTimeKey('h', $event)"
          />
          <i>:</i>
          <input
            :value="minutes"
            inputmode="numeric"
            maxlength="2"
            :aria-label="tr.time.minutes"
            @focus="startEdit('m', $event)"
            @input="draft = ($event.target as HTMLInputElement).value"
            @blur="commit"
            @keydown="onTimeKey('m', $event)"
          />
        </span>
      </label>
      <button class="today" @click="today">{{ tr.time.today }}</button>
    </footer>
  </div>
</template>

<style scoped>
.picker {
  position: absolute;
  right: -14px;
  bottom: calc(100% + 26px);
  width: 300px;
  padding: 12px 14px 12px;
  border-radius: 16px;
  background: var(--glass-strong);
  z-index: 20;
}
header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}
.nav {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  color: var(--text-2);
  transition: background 0.2s, color 0.2s;
}
.nav:hover {
  background: rgba(255, 255, 255, 0.06);
  color: var(--gold);
}
.flip {
  transform: rotate(180deg);
}
.title {
  padding: 4px 10px;
  border-radius: 8px;
  font-size: 15.5px;
  font-weight: 650;
  color: var(--text-1);
  font-variant-numeric: tabular-nums;
  transition: background 0.2s, color 0.2s;
}
.title:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.06);
  color: var(--gold);
}
.title.static {
  cursor: default;
  opacity: 1;
}
/* jours */
.days {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 2px;
}
.wd {
  padding: 4px 0 6px;
  text-align: center;
  font-size: 9.5px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--text-4);
}
.day {
  position: relative;
  height: 32px;
  border-radius: 8px;
  font-size: 12.5px;
  color: var(--text-2);
  font-variant-numeric: tabular-nums;
  transition: background 0.15s, color 0.15s;
}
.day:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.06);
  color: var(--text-1);
}
.day:focus-visible {
  outline: 1px solid var(--gold);
  outline-offset: -1px;
}
.day.out {
  color: var(--text-4);
}
.day.today::after {
  content: '';
  position: absolute;
  left: 50%;
  bottom: 4px;
  width: 3px;
  height: 3px;
  margin-left: -1.5px;
  border-radius: 50%;
  background: var(--gold);
}
.day.sel {
  background: var(--gold-soft);
  color: var(--gold);
  font-weight: 600;
  box-shadow: inset 0 0 0 1px rgba(216, 182, 115, 0.45);
}
.day:disabled,
.cell:disabled {
  opacity: 0.25;
  cursor: default;
}
/* mois et années */
.grid {
  display: grid;
  gap: 4px;
  padding: 2px 0 4px;
}
.months {
  grid-template-columns: repeat(3, 1fr);
}
.years {
  grid-template-columns: repeat(4, 1fr);
}
.cell {
  height: 38px;
  border-radius: 9px;
  font-size: 13px;
  color: var(--text-2);
  font-variant-numeric: tabular-nums;
  transition: background 0.15s, color 0.15s;
}
.cell:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.06);
  color: var(--text-1);
}
.cell.sel {
  background: var(--gold-soft);
  color: var(--gold);
  font-weight: 600;
}
/* heure et retour au présent */
footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px solid var(--hairline);
}
.time {
  display: flex;
  align-items: center;
  gap: 10px;
}
.hm {
  display: flex;
  align-items: center;
  gap: 3px;
}
.hm i {
  font-style: normal;
  color: var(--text-3);
}
.hm input {
  width: 34px;
  height: 28px;
  border-radius: 7px;
  border: 1px solid var(--hairline-strong);
  background: rgba(0, 0, 0, 0.35);
  color: var(--text-1);
  font: inherit;
  font-size: 13px;
  text-align: center;
  font-variant-numeric: tabular-nums;
  outline: none;
}
.hm input:focus {
  border-color: var(--gold);
  box-shadow: 0 0 0 3px rgba(216, 182, 115, 0.12);
}
.today {
  padding: 6px 10px;
  border-radius: 8px;
  font-size: 12px;
  color: var(--gold);
  transition: background 0.2s;
}
.today:hover {
  background: var(--gold-soft);
}
/* apparition et disparition en fondu */
.picker.pop-enter-active {
  transition: opacity 0.3s var(--ease), transform 0.3s var(--ease);
}
.picker.pop-leave-active {
  transition: opacity 0.2s ease-in, transform 0.2s ease-in;
}
.picker.pop-enter-from,
.picker.pop-leave-to {
  opacity: 0;
  transform: translateY(6px);
}
@media (max-width: 720px) {
  .picker {
    position: fixed;
    right: var(--gutter);
    left: var(--gutter);
    bottom: calc(var(--gutter) + var(--timebar-h) + 8px + env(safe-area-inset-bottom, 0px));
    width: auto;
  }
}
/* téléphone à l'horizontale : au-dessus de la barre du temps (en bas à gauche), défilant s'il manque de hauteur */
@media (orientation: landscape) and (max-height: 500px) {
  .picker {
    position: absolute;
    left: auto;
    right: -12px;
    bottom: calc(100% + 20px);
    width: 280px;
    padding: 8px 12px;
    max-height: calc(100dvh - var(--bottom-gap) - var(--timebar-h) - 12px - var(--gutter));
    overflow-y: auto;
  }
  /* cases resserrées : le mois entier tient dans la hauteur d'un téléphone couché */
  header {
    margin-bottom: 4px;
  }
  .nav {
    width: 26px;
    height: 26px;
  }
  .wd {
    padding: 2px 0 4px;
  }
  .day {
    height: 24px;
  }
  .cell {
    height: 30px;
  }
  footer {
    margin-top: 6px;
    padding-top: 6px;
  }
}
</style>
