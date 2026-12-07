<template>
  <v-card v-if="items.length" class="mb-6">
    <v-card-title>Buy soon</v-card-title>
    <v-list density="compact">
      <v-list-item v-for="f in items" :key="f.id" @click="emit('select', f)">
        <template #prepend>
          <div
            :style="{
              backgroundColor: f.hexColor,
              width: '20px',
              height: '20px',
              borderRadius: '4px',
              border: '1px solid #ccc',
              flexShrink: 0
            }"
            class="mr-3"
          ></div>
        </template>
        <v-list-item-title>{{ f.brand }} {{ f.type }} {{ f.color }}</v-list-item-title>
        <v-list-item-subtitle>{{ openTitle(f) }}</v-list-item-subtitle>
        <template #append>
          <v-chip v-if="isOut(f)" color="red" size="small" label>Out</v-chip>
        </template>
      </v-list-item>
    </v-list>
  </v-card>
</template>

<script setup>
import { computed } from 'vue'
import { store } from '../stores/filamentStore.js'
import { OPEN_STATES, buySoonList, isOut } from '../composables/useStock.js'

const emit = defineEmits(['select'])

const items = computed(() => buySoonList(store.activeFilaments))

function openTitle(f) {
  const state = OPEN_STATES.find(s => s.value === f.stock.open)
  return state ? state.title : 'None'
}
</script>
