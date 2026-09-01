<template>
  <div v-if="hasActiveFilters" class="d-flex align-center flex-wrap ga-2 mb-6">
    <span class="text-caption">Filters:</span>
    <v-chip
      v-for="chip in activeChips"
      :key="chip.key"
      closable
      @click:close="clearFilter(chip.key)"
    >
      {{ chip.label }}
    </v-chip>
    <v-btn
      v-if="activeChips.length > 1"
      variant="text"
      size="small"
      @click="clearAll"
    >
      Clear all
    </v-btn>
  </div>
</template>

<script setup>
import { activeChips, clearAll, clearFilter, hasActiveFilters } from '../composables/usePurchaseFilters.js'
</script>
