<template>
  <v-dialog v-model="visible" max-width="450px">
    <v-card>
      <v-card-title>Sample Card</v-card-title>
      <v-card-text>
        <v-text-field v-for="f in FIELDS" :key="f.key" :label="f.label"
                      :model-value="fields[f.key]" @update:model-value="v => fields[f.key] = v"
                      :disabled="rendering" density="compact" class="upper-input" />
        <v-alert v-if="error" type="error" variant="tonal" density="compact">
          <div>{{ errorMessage }}</div>
          <pre v-if="error.detail && error.code !== 'NO_TEMPLATE'" class="text-caption mt-2 error-detail">{{ error.detail }}</pre>
        </v-alert>
      </v-card-text>
      <v-card-actions>
        <v-checkbox v-if="filament" label="Mark card printed" :model-value="!!filament.cardPrinted"
                    @update:model-value="v => store.setCardPrinted(filament.id, !!v)"
                    density="compact" hide-details class="ml-2" />
        <v-spacer></v-spacer>
        <v-btn @click="visible = false">Close</v-btn>
        <v-btn color="primary" prepend-icon="mdi-download" :loading="rendering" :disabled="rendering || !canDownload"
               @click="download">
          Download STL
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { store } from '../stores/filamentStore.js'
import { cardText, cardFilename } from '../composables/useCards.js'
import { renderCard } from '../composables/useCardRenderer.js'

const FIELDS = [
  { key: 'color', label: 'Color' },
  { key: 'brand', label: 'Brand' },
  { key: 'materialType', label: 'Material type' },
  { key: 'material', label: 'Material' }
]

const props = defineProps({
  modelValue: Boolean,
  filament: { type: Object, default: null }
})

const emit = defineEmits(['update:modelValue'])

const visible = ref(false)
const fields = reactive({ color: '', brand: '', materialType: '', material: '' })
const rendering = ref(false)
const error = ref(null)

const canDownload = computed(() => FIELDS.every(f => (fields[f.key] || '').trim() !== ''))

const errorMessage = computed(() => {
  if (!error.value) return ''
  if (error.value.code === 'NO_TEMPLATE') {
    return 'Card template not found — check the filament-cards mount in docker-compose.yml'
  }
  return error.value.message
})

watch(() => props.modelValue, (val) => {
  visible.value = val
  if (val) {
    Object.assign(fields, props.filament ? cardText(props.filament) : { color: '', brand: '', materialType: '', material: '' })
    error.value = null
  }
})

watch(visible, (val) => {
  if (val !== props.modelValue) emit('update:modelValue', val)
})

async function download() {
  rendering.value = true
  error.value = null
  try {
    const values = Object.fromEntries(FIELDS.map(f => [f.key, (fields[f.key] || '').toUpperCase()]))
    const blob = await renderCard(values)
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = cardFilename(values)
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  } catch (e) {
    error.value = { code: e.code, message: e.message, detail: e.detail }
  } finally {
    rendering.value = false
  }
}
</script>

<style scoped>
.upper-input :deep(input) {
  text-transform: uppercase;
}

.error-detail {
  white-space: pre-wrap;
  max-height: 160px;
  overflow: auto;
}
</style>
