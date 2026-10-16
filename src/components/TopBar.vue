<script setup lang="ts">
import { tr } from '../i18n'
import { app, engineRef, setLang } from '../state/app'
import Icon from './Icon.vue'
import LayerMenu from './LayerMenu.vue'
import SearchBar from './SearchBar.vue'

function overview() {
  engineRef.value?.overview()
}
</script>

<template>
  <header class="topbar">
    <div class="brand" data-ui-block>
      <div class="titles">
        <div class="display name">{{ tr.appName }}</div>
        <div class="eyebrow sub">{{ tr.appSubtitle }}</div>
      </div>
    </div>

    <SearchBar class="find" />

    <div class="tools glass-shell" data-ui-block data-panel="tools">
      <button class="tool" :title="`${tr.overview} (${app.lang === 'fr' ? 'Échap' : 'Esc'})`" :aria-label="tr.overview" @click="overview"><Icon name="home" :size="18" /></button>

      <div class="segmented" role="radiogroup" :aria-label="tr.scale.title" :title="`${tr.scale.title} (E)`">
        <span class="seg-label" aria-hidden="true">{{ tr.scale.title }}</span>
        <button role="radio" :aria-checked="app.scaleMode === 'atlas'" :class="{ on: app.scaleMode === 'atlas' }" :title="tr.scale.atlasHint" @click="app.scaleMode = 'atlas'">{{ tr.scale.atlas }}</button>
        <button role="radio" :aria-checked="app.scaleMode === 'real'" :class="{ on: app.scaleMode === 'real' }" :title="tr.scale.realHint" @click="app.scaleMode = 'real'">{{ tr.scale.real }}</button>
      </div>

      <div class="layers-wrap">
        <button class="tool" :class="{ on: app.ui.layersOpen }" :title="tr.layers.title" :aria-label="tr.layers.title" :aria-expanded="app.ui.layersOpen" @click="app.ui.layersOpen = !app.ui.layersOpen">
          <Icon name="layers" :size="18" />
        </button>
        <Transition name="pop"><LayerMenu v-if="app.ui.layersOpen" /></Transition>
      </div>

      <button class="tool lang" :title="tr.language" :aria-label="tr.language" @click="setLang(app.lang === 'fr' ? 'en' : 'fr')">
        <span :class="{ on: app.lang === 'fr' }">FR</span><span class="sep">/</span><span :class="{ on: app.lang === 'en' }">EN</span>
      </button>
      <button class="tool" :title="tr.help" :aria-label="tr.help" @click="app.ui.helpOpen = true"><Icon name="help" :size="18" /></button>
      <button class="tool" :title="tr.credits" :aria-label="tr.credits" @click="app.ui.creditsOpen = true"><Icon name="credits" :size="18" /></button>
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
.lang {
  display: flex;
  gap: 2px;
  font-size: 11px;
  letter-spacing: 0.12em;
  color: var(--text-4);
}
.lang .on {
  color: var(--gold);
}
.lang .sep {
  opacity: 0.4;
}
.segmented {
  display: flex;
  padding: 3px;
  border-radius: 10px;
  background: rgba(0, 0, 0, 0.35);
  margin: 0 4px;
}
.seg-label {
  align-self: center;
  padding: 0 7px 0 8px;
  font-size: 9.5px;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: var(--text-4);
}
.segmented button {
  padding: 5px 12px;
  border-radius: 7px;
  font-size: 11px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--text-3);
  transition: background 0.25s, color 0.25s;
}
.segmented button.on {
  background: var(--gold-soft);
  color: var(--gold);
}
.layers-wrap {
  position: relative;
}
/* largeur moyenne : l'intitulé « Échelle » s'efface pour laisser de la place à la recherche */
@media (max-width: 1100px) {
  .seg-label {
    display: none;
  }
}
/* plus étroit : la recherche passe sur sa propre ligne, sous le titre et les outils */
@media (max-width: 860px) {
  .topbar {
    grid-template-columns: auto minmax(0, 1fr);
    grid-template-areas: 'brand tools' 'find find';
    column-gap: 10px;
    row-gap: 10px;
  }
}
@media (max-width: 720px) {
  .titles .sub {
    display: none;
  }
  .name {
    font-size: 15px;
    letter-spacing: 0.2em;
  }
  .segmented button {
    padding: 5px 8px;
  }
  .tool {
    min-width: 30px;
    padding: 0 5px;
  }
}
/* téléphone : les outils occupent toute la largeur, sans le titre */
@media (max-width: 560px) {
  .topbar {
    grid-template-columns: minmax(0, 1fr);
    grid-template-areas: 'tools' 'find';
  }
  .brand {
    display: none;
  }
}
</style>
