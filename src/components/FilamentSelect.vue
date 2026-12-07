<template>
  <v-autocomplete
    :model-value="modelValue"
    @update:model-value="$emit('update:modelValue', $event)"
    :items="store.activeFilaments"
    :item-title="getFilamentSearchText"
    item-value="id"
    :label="label"
    :clearable="clearable"
    :required="required"
    chips
  >
    <template v-slot:item="{ props, item }">
      <v-list-item v-bind="props" title="" v-if="item && item.raw">
        <FilamentSwatch :filament="item.raw" />
      </v-list-item>
    </template>
    <template v-slot:chip="{ props, item }">
      <v-chip v-bind="props" v-if="item && item.value">
        <FilamentSwatch :filament="store.getFilamentById(item.value)" single-line />
      </v-chip>
    </template>
  </v-autocomplete>
</template>

<script setup>
import { store } from '../stores/filamentStore.js'
import FilamentSwatch from './FilamentSwatch.vue'
import { getFilamentSearchText } from '../composables/useFormatting.js'

defineProps({
  modelValue: [String, Number, null],
  label: {
    type: String,
    default: 'Select filament'
  },
  clearable: {
    type: Boolean,
    default: false
  },
  required: {
    type: Boolean,
    default: false
  }
})

defineEmits(['update:modelValue'])
</script>
