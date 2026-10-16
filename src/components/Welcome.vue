<script setup lang="ts">
import { computed, ref } from 'vue'
import { tr } from '../i18n'
import { app } from '../state/app'
import Modal from './Modal.vue'

/** Écran tactile : « pincer » plutôt que « molette ». */
const touch = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches
const rows = computed(() => tr.value.welcome.rows(touch))

/** Case « Ne plus afficher » : le message revient à chaque visite, sauf si le visiteur l'a cochée. */
const hide = ref(false)
function close() {
  app.ui.welcomeOpen = false
  if (!hide.value) return
  try {
    localStorage.setItem(HIDE_KEY, '1')
  } catch {
    /* stockage indisponible : le message reviendra à la prochaine visite */
  }
}
</script>

<script lang="ts">
const HIDE_KEY = 'planetaire.welcome.hide'

/** Vrai si le visiteur a demandé à ne plus voir le message d'accueil. */
export function welcomeHidden(): boolean {
  try {
    return localStorage.getItem(HIDE_KEY) === '1'
  } catch {
    return false
  }
}
</script>

<template>
  <!-- pas de croix : « Explorer » ferme le message (comme Échap ou un clic à côté) -->
  <Modal :open="app.ui.welcomeOpen" :title="tr.welcome.title(tr.appName)" no-close @close="close">
    <p class="lead display">{{ tr.welcome.lead }}</p>
    <dl class="how">
      <div v-for="[k, v] in rows" :key="k" class="row">
        <dt>{{ k }}</dt>
        <dd>{{ v }}</dd>
      </div>
    </dl>
    <p class="foot">{{ tr.welcome.foot }}</p>
    <footer>
      <label class="hide">
        <input v-model="hide" type="checkbox" />
        <span>{{ tr.welcome.hide }}</span>
      </label>
      <button class="go" @click="close">{{ tr.welcome.go }}</button>
    </footer>
  </Modal>
</template>

<style scoped>
.lead {
  margin: 0 0 18px;
  font-size: 15.5px;
  line-height: 1.6;
  color: var(--text-1);
}
/* un trait par ligne, sous la ligne entière ; les colonnes restent alignées d'une ligne à l'autre (sous-grille) et
   l'intitulé suit la ligne de base de la description */
.how {
  display: grid;
  grid-template-columns: auto 1fr;
  margin: 0;
  border-top: 1px solid var(--hairline);
}
.row {
  grid-column: 1 / -1;
  display: grid;
  grid-template-columns: subgrid;
  align-items: baseline;
  column-gap: 18px;
  padding: 10px 0;
  border-bottom: 1px solid var(--hairline);
}
dt {
  font-size: 10.5px;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--gold);
  white-space: nowrap;
}
dd {
  margin: 0;
  font-size: 13px;
  line-height: 1.5;
  color: var(--text-2);
}
footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-top: 20px;
}
.foot {
  margin: 14px 0 0;
  font-size: 12px;
  color: var(--text-3);
}
.hide {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
  color: var(--text-2);
  cursor: pointer;
  user-select: none;
}
.hide input {
  width: 15px;
  height: 15px;
  margin: 0;
  accent-color: var(--gold);
  cursor: pointer;
}
.go {
  flex: none;
  padding: 9px 22px;
  border-radius: 999px;
  border: 1px solid rgba(216, 182, 115, 0.5);
  color: var(--gold);
  font-size: 13px;
  letter-spacing: 0.06em;
  transition: background 0.2s, border-color 0.2s;
}
.go:hover {
  background: var(--gold-soft);
  border-color: var(--gold);
}
/* écran étroit : l'intitulé au-dessus de sa description */
@media (max-width: 520px) {
  .how,
  .row {
    grid-template-columns: 1fr;
  }
  .row {
    row-gap: 2px;
  }
}
</style>
