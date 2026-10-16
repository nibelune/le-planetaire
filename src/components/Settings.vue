<script setup lang="ts">
import type { Lang } from '../data/types'
import { tr } from '../i18n'
import { app, setLang } from '../state/app'
import CreditsContent from './CreditsContent.vue'
import Flag from './Flag.vue'
import Modal from './Modal.vue'

/** Fenêtre unique : réglages (langue, Voie lactée, qualité), aide (commandes), sources et crédits. */
const tabs = ['settings', 'help', 'credits'] as const
const langs: Lang[] = ['fr', 'en']
const LANG_NAMES: Record<Lang, string> = { fr: 'Français', en: 'English' }
</script>

<template>
  <Modal :open="app.ui.settingsOpen" :title="tr.settings.title" fixed @close="app.ui.settingsOpen = false">
    <nav class="tabs" role="tablist">
      <button
        v-for="t in tabs"
        :key="t"
        role="tab"
        :aria-selected="app.ui.settingsTab === t"
        :class="{ on: app.ui.settingsTab === t }"
        @click="app.ui.settingsTab = t"
      >
        {{ tr.settings.tabs[t] }}
      </button>
    </nav>

    <!-- réglages -->
    <section v-if="app.ui.settingsTab === 'settings'" role="tabpanel" class="panel">
      <div class="field">
        <div class="eyebrow label">{{ tr.settings.language }}</div>
        <div class="seg">
          <button v-for="l in langs" :key="l" :class="{ on: app.lang === l }" :aria-pressed="app.lang === l" @click="setLang(l)">
            <Flag :lang="l" />{{ LANG_NAMES[l] }}
          </button>
        </div>
      </div>
      <label class="field range">
        <span class="eyebrow label">{{ tr.settings.milkyWay }}</span>
        <input v-model.number="app.milkyWay" type="range" min="0" max="2" step="0.05" />
      </label>
      <div class="field">
        <div class="eyebrow label">{{ tr.quality.title }}</div>
        <div class="seg">
          <button :class="{ on: app.quality === 'high' }" :aria-pressed="app.quality === 'high'" @click="app.quality = 'high'">{{ tr.quality.high }}</button>
          <button :class="{ on: app.quality === 'medium' }" :aria-pressed="app.quality === 'medium'" @click="app.quality = 'medium'">{{ tr.quality.medium }}</button>
        </div>
        <p class="hint">{{ app.quality === 'high' ? tr.quality.highHint : tr.quality.mediumHint }}</p>
      </div>
    </section>

    <!-- aide : toutes les commandes -->
    <section v-else-if="app.ui.settingsTab === 'help'" role="tabpanel" class="panel">
      <dl class="help">
        <template v-for="[k, v] in tr.helpRows" :key="k">
          <dt><kbd>{{ k }}</kbd></dt>
          <dd>{{ v }}</dd>
        </template>
      </dl>
    </section>

    <!-- sources et crédits -->
    <section v-else role="tabpanel" class="panel">
      <CreditsContent />
    </section>
  </Modal>
</template>

<style scoped>
.tabs {
  display: flex;
  gap: 4px;
  padding: 3px;
  margin-bottom: 18px;
  border-radius: 10px;
  background: rgba(0, 0, 0, 0.35);
}
.tabs button {
  flex: 1;
  padding: 7px 8px;
  border-radius: 8px;
  font-size: 12px;
  letter-spacing: 0.06em;
  color: var(--text-3);
  transition: background 0.2s, color 0.2s;
}
.tabs button:hover {
  color: var(--text-1);
}
.tabs button.on {
  background: var(--gold-soft);
  color: var(--gold);
}
.panel {
  min-height: 220px;
}
.field + .field {
  margin-top: 22px;
}
.label {
  display: block;
  margin-bottom: 10px;
}
.seg {
  display: flex;
  gap: 4px;
  padding: 3px;
  background: rgba(0, 0, 0, 0.35);
  border-radius: 9px;
}
.seg button {
  flex: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 7px;
  border-radius: 7px;
  font-size: 12.5px;
  color: var(--text-3);
  transition: background 0.2s, color 0.2s;
}
.seg button.on {
  background: var(--gold-soft);
  color: var(--gold);
}
.hint {
  margin: 8px 0 0;
  font-size: 11.5px;
  line-height: 1.45;
  color: var(--text-3);
}
/* luminosité de la Voie lactée */
.range {
  display: block;
}
.range input {
  width: 100%;
  height: 17px;
  appearance: none;
  -webkit-appearance: none;
  background: transparent;
  cursor: pointer;
}
.range input::-webkit-slider-runnable-track {
  height: 3px;
  border-radius: 2px;
  background: linear-gradient(90deg, var(--gold-soft), rgba(255, 255, 255, 0.12));
}
.range input::-moz-range-track {
  height: 3px;
  border-radius: 2px;
  background: rgba(255, 255, 255, 0.12);
}
.range input::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 13px;
  height: 13px;
  margin-top: -5px;
  border-radius: 50%;
  background: var(--gold);
  box-shadow: 0 0 8px var(--gold-glow);
}
.range input::-moz-range-thumb {
  width: 13px;
  height: 13px;
  border: 0;
  border-radius: 50%;
  background: var(--gold);
}
/* aide */
.help {
  display: grid;
  grid-template-columns: auto 1fr;
  margin: 0;
}
.help dt,
.help dd {
  padding: 9px 0;
  border-bottom: 1px solid var(--hairline);
}
.help dd {
  margin: 0 0 0 18px;
  color: var(--text-2);
  font-size: 13px;
}
.help kbd {
  font-family: var(--font-ui);
  font-size: 11px;
  letter-spacing: 0.06em;
  padding: 3px 8px;
  border: 1px solid var(--hairline-strong);
  border-radius: 6px;
  color: var(--gold);
  white-space: nowrap;
}
</style>
