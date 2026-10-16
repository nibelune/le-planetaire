<script setup lang="ts">
import { ref } from 'vue'
import { tr } from '../i18n'
import { app, setLang } from '../state/app'
import Icon from './Icon.vue'
import LayerMenu from './LayerMenu.vue'
import SearchBar from './SearchBar.vue'

const search = ref<InstanceType<typeof SearchBar>>()
/** Loupe (téléphone) : ouvre le champ de recherche et lui donne la main, ou le referme. */
function toggleSearch() {
  if (app.ui.searchOpen) search.value?.close()
  else search.value?.focusInput()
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

    <SearchBar ref="search" class="find" :class="{ shown: app.ui.searchOpen }" />

    <div class="tools glass-shell" data-ui-block data-panel="tools">
      <!-- téléphone seulement ; pointerdown.prevent : le champ ouvert garde la main jusqu'au clic qui le referme -->
      <button class="tool search-toggle" :class="{ on: app.ui.searchOpen }" :title="tr.search" :aria-label="tr.search" :aria-expanded="app.ui.searchOpen" @pointerdown.prevent @click="toggleSearch">
        <Icon name="search" :size="18" />
      </button>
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
.layers-wrap {
  position: relative;
}
/* loupe : seulement sur téléphone, où le champ de recherche est masqué par défaut */
.search-toggle {
  display: none;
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
  .tool {
    min-width: 30px;
    padding: 0 5px;
  }
  .search-toggle {
    display: grid;
  }
  /* le champ de recherche devient un calque posé sous la barre d'outils, qui apparaît et disparaît en fondu
     sans déplacer le reste ; fermé, il reste focalisable (la loupe lui donne la main dans le même geste,
     condition pour que le clavier s'ouvre sur iPhone) */
  .topbar {
    grid-template-areas: 'brand tools';
  }
  .find {
    grid-area: auto;
    position: absolute;
    top: calc(100% + 10px);
    left: 0;
    right: 0;
    transition: opacity 0.3s var(--ease);
  }
  .find:not(.shown) {
    opacity: 0;
    pointer-events: none;
  }
}
/* téléphone : les outils occupent toute la largeur, sans le titre */
@media (max-width: 560px) {
  .topbar {
    grid-template-columns: minmax(0, 1fr);
    grid-template-areas: 'tools';
  }
  .brand {
    display: none;
  }
}
</style>
