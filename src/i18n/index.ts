import { computed } from 'vue'
import { app } from '../state/app'
import { DICTS, type Dict } from './dicts'

/** Dictionnaire courant (réactif à la langue) ; les textes eux-mêmes sont dans dicts.ts. */
export const tr = computed<Dict>(() => DICTS[app.lang])
