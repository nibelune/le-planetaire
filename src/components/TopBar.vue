<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { tr } from '../i18n'
import { app } from '../state/app'
import Icon from './Icon.vue'
import LayerMenu from './LayerMenu.vue'
import SearchBar from './SearchBar.vue'

const nameEl = ref<HTMLElement>()
const subEl = ref<HTMLElement>()

/** Espacements de départ (em) et bornes : titre aéré jusqu'à 0,5 em, sous-titre resserré jusqu'à 0,08 em. */
const NAME_LS = 0.26
const NAME_LS_MAX = 0.5
const SUB_LS = 0.22
const SUB_LS_MIN = 0.08
/**
 * Titre et sous-titre de même largeur (grand écran) : le titre s'aère d'abord pour rejoindre le sous-titre, et si
 * cela ne suffit pas (« The Orrery », bien plus court que son sous-titre), le sous-titre se resserre un peu.
 * L'espacement après la dernière lettre ne compte pas dans la largeur visible.
 */
function fitBrand() {
  const name = nameEl.value
  const sub = subEl.value
  if (!name || !sub) return
  name.style.letterSpacing = ''
  sub.style.letterSpacing = ''
  // titre masqué (écran moyen ou téléphone) : rien à aligner
  if (!sub.offsetParent) return
  const fsN = parseFloat(getComputedStyle(name).fontSize)
  const fsS = parseFloat(getComputedStyle(sub).fontSize)
  const gapsN = Math.max(1, [...(name.textContent ?? '')].length - 1)
  const gapsS = Math.max(1, [...(sub.textContent ?? '')].length - 1)
  const wN = name.getBoundingClientRect().width - NAME_LS * fsN
  const wS = sub.getBoundingClientRect().width - SUB_LS * fsS
  if (wN >= wS) {
    // titre déjà le plus large : le sous-titre s'aère pour le rejoindre
    sub.style.letterSpacing = `${SUB_LS * fsS + (wN - wS) / gapsS}px`
    return
  }
  const wNmax = wN + (gapsN * (NAME_LS_MAX - NAME_LS) * fsN)
  const target = Math.max(Math.min(wS, wNmax), wS - gapsS * (SUB_LS - SUB_LS_MIN) * fsS)
  name.style.letterSpacing = `${NAME_LS * fsN + (target - wN) / gapsN}px`
  sub.style.letterSpacing = `${SUB_LS * fsS + (target - wS) / gapsS}px`
}
/** même seuil que la feuille de style : en dessous, le titre est masqué (il est mesuré quand il réapparaît) */
const compact = typeof window !== 'undefined' ? window.matchMedia('(max-width: 1279.98px)') : null
onMounted(() => {
  document.fonts?.ready.then(fitBrand)
  fitBrand()
  compact?.addEventListener('change', fitBrand)
})
onBeforeUnmount(() => compact?.removeEventListener('change', fitBrand))
watch(
  () => app.lang,
  () => nextTick(fitBrand),
)
</script>

<template>
  <header class="topbar">
    <div class="brand" data-ui-block>
      <div class="titles">
        <div ref="nameEl" class="display name">{{ tr.appName }}</div>
        <div ref="subEl" class="eyebrow sub">{{ tr.appSubtitle }}</div>
      </div>
    </div>

    <SearchBar class="find" />

    <div class="tools glass-shell" data-ui-block data-panel="tools">
      <div class="layers-wrap">
        <button class="tool" :class="{ on: app.ui.layersOpen }" :title="tr.layers.title" :aria-label="tr.layers.title" :aria-expanded="app.ui.layersOpen" @click="app.ui.layersOpen = !app.ui.layersOpen">
          <Icon name="layers" :size="18" />
        </button>
        <Transition name="pop"><LayerMenu v-if="app.ui.layersOpen" /></Transition>
      </div>

      <!-- langue, Voie lactée, qualité, aide et crédits : une seule fenêtre -->
      <button
        class="tool"
        :class="{ on: app.ui.settingsOpen }"
        :title="tr.settings.button"
        :aria-label="tr.settings.button"
        @click="(app.ui.settingsTab = 'settings'), (app.ui.settingsOpen = true)"
      >
        <Icon name="sliders" :size="18" />
      </button>
    </div>
  </header>
</template>

<style scoped>
/* titre à gauche, recherche au centre de l'écran, outils à droite */
.topbar {
  position: absolute;
  top: calc(var(--gutter) + env(safe-area-inset-top, 0px));
  left: var(--gutter);
  right: var(--gutter);
  display: grid;
  grid-template-columns: 1fr minmax(180px, 440px) 1fr;
  grid-template-areas: 'brand find tools';
  align-items: center;
  column-gap: 16px;
  pointer-events: none;
  z-index: 20;
}
.topbar > * {
  pointer-events: auto;
}
.brand {
  grid-area: brand;
  justify-self: start;
  /* le titre ne se coupe jamais : c'est la recherche qui cède de la place */
  white-space: nowrap;
}
.find {
  grid-area: find;
}
/* titre et sous-titre à leur largeur naturelle : fitBrand() les aligne (même largeur) */
.name,
.sub {
  width: max-content;
}
.name {
  font-size: 19px;
  font-weight: 600;
  letter-spacing: 0.26em;
  text-transform: uppercase;
  line-height: 1;
  color: var(--text-1);
  text-shadow: 0 0 18px rgba(0, 0, 0, 0.8);
}
.sub {
  margin-top: 5px;
  font-size: 9.5px;
  color: var(--text-3);
}
.tools {
  grid-area: tools;
  justify-self: end;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 5px;
  border-radius: 14px;
}
.tool {
  height: 34px;
  min-width: 34px;
  padding: 0 8px;
  border-radius: 9px;
  display: grid;
  place-items: center;
  color: var(--text-2);
  transition: background 0.2s, color 0.2s;
}
.tool:hover,
.tool.on {
  background: rgba(255, 255, 255, 0.06);
  color: var(--text-1);
}
.layers-wrap {
  position: relative;
}
/* écran moyen : sans le titre, la recherche à gauche */
@media (max-width: 1279.98px) {
  .topbar {
    grid-template-columns: minmax(0, 440px) 1fr auto;
    grid-template-areas: 'find . tools';
  }
  .brand {
    display: none;
  }
}
/* téléphone : la recherche prend toute la place laissée par les outils */
@media (max-width: 720px) {
  .topbar {
    grid-template-columns: minmax(0, 1fr) auto;
    grid-template-areas: 'find tools';
    column-gap: 10px;
  }
  .tool {
    min-width: 30px;
    padding: 0 5px;
  }
}
/* téléphone à l'horizontale : la recherche à gauche, de largeur contenue (sinon elle barrerait tout le haut), les
   outils à droite */
@media (orientation: landscape) and (max-height: 500px) {
  .topbar {
    grid-template-columns: minmax(0, 360px) 1fr auto;
    grid-template-areas: 'find . tools';
    column-gap: 10px;
  }
  .brand {
    display: none;
  }
  .tool {
    min-width: 30px;
    padding: 0 5px;
  }
}
</style>
