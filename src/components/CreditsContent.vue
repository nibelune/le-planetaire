<script setup lang="ts">
import { computed } from 'vue'
import { tr } from '../i18n'
import { app, engineRef } from '../state/app'

const textureCredits = computed(() => engineRef.value?.credits() ?? [])
const data = computed(() =>
  app.lang === 'fr'
    ? [
        ['NASA / JPL — Solar System Dynamics', 'Éléments orbitaux moyens des satellites, paramètres physiques, découvertes · SBDB · Horizons'],
        ['Astronomy Engine (Don Cross, MIT)', 'VSOP87, ELP/MPP02, L1.2 (satellites galiléens), modèles de rotation IAU 2015'],
        ['Yale Bright Star Catalog (Hoffleit & Warren)', '9 096 étoiles jusqu’à la magnitude 6,5'],
        ['Catalogue Hipparcos (ESA 1997, via VizieR / CDS)', '75 783 étoiles plus faibles, jusqu’à la magnitude 9'],
        ['NASA Planetary Fact Sheets', 'Données physiques des planètes'],
        ['CelesTrak (T. S. Kelso)', 'Éléments orbitaux GP de tous les satellites artificiels actifs'],
        ['NASA / JPL-Caltech — MMGIS', 'Trajets de Curiosity et Perseverance sur Mars'],
      ]
    : [
        ['NASA / JPL — Solar System Dynamics', 'Mean orbital elements of moons, physical parameters, discovery circumstances · SBDB · Horizons'],
        ['Astronomy Engine (Don Cross, MIT)', 'VSOP87, ELP/MPP02, L1.2 (Galilean moons), IAU 2015 rotation models'],
        ['Yale Bright Star Catalog (Hoffleit & Warren)', '9,096 stars down to magnitude 6.5'],
        ['Hipparcos Catalogue (ESA 1997, via VizieR / CDS)', '75,783 fainter stars, down to magnitude 9'],
        ['NASA Planetary Fact Sheets', 'Physical data of the planets'],
        ['CelesTrak (T. S. Kelso)', 'GP orbital elements of all active artificial satellites'],
        ['NASA / JPL-Caltech — MMGIS', 'Curiosity and Perseverance traverses on Mars'],
      ],
)
const software = ['Vue 3 (MIT)', 'three.js (MIT)', 'postprocessing (Zlib)', 'astronomy-engine (MIT)', 'Nunito & Inter (SIL OFL)']
</script>

<template>
  <div class="credits">
    <p class="intro display">{{ tr.creditsIntro }}</p>
    <h3 class="eyebrow">{{ tr.creditsMade }}</h3>
    <ul>
      <li><a class="author" href="mailto:benoit.schiex@proton.me">Benoît Schiex</a></li>
    </ul>
    <h3 class="eyebrow">{{ tr.creditsData }}</h3>
    <ul>
      <li v-for="[a, b] in data" :key="a">
        <strong>{{ a }}</strong><span>{{ b }}</span>
      </li>
    </ul>
    <h3 class="eyebrow">{{ tr.creditsTextures }}</h3>
    <ul>
      <li v-for="c in textureCredits" :key="c">
        <span>{{ c }}</span>
      </li>
      <li><span>{{ app.lang === 'fr' ? 'Surfaces procédurales (petits corps sans cartographie) — Le planétaire' : 'Procedural surfaces (unmapped small bodies) — The Orrery' }}</span></li>
    </ul>
    <h3 class="eyebrow">{{ tr.creditsCode }}</h3>
    <p class="soft">{{ software.join(' · ') }}</p>
  </div>
</template>

<style scoped>
.intro {
  font-size: 14px;
  line-height: 1.6;
  color: var(--text-2);
  margin: 0 0 18px;
}
h3 {
  margin: 18px 0 8px;
}
ul {
  list-style: none;
  margin: 0;
  padding: 0;
}
li {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 7px 0;
  border-bottom: 1px solid var(--hairline);
  font-size: 12.5px;
  color: var(--text-2);
}
strong {
  font-weight: 500;
  color: var(--text-1);
}
.author {
  align-self: flex-start;
  font-size: 13px;
  color: var(--gold);
  text-decoration: none;
  border-bottom: 1px solid rgba(216, 182, 115, 0.35);
  transition: border-color 0.2s;
}
.author:hover {
  border-bottom-color: var(--gold);
}
.soft {
  font-size: 12.5px;
  color: var(--text-3);
  line-height: 1.6;
}
</style>
