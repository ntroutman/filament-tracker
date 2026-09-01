<template>
  <v-card class="pa-4 chart-card" :subtitle="title">
    <v-btn
      v-if="option"
      class="chart-card__expand"
      icon
      variant="plain"
      size="small"
      aria-label="Expand chart"
      title="Expand chart"
      @click="expanded = true"
    >
      <v-icon>mdi-arrow-expand</v-icon>
    </v-btn>
    <v-chart
      v-if="option"
      :option="option"
      :style="{ height: '300px', cursor: clickable ? 'pointer' : undefined }"
      autoresize
      @click="$emit('chart-click', $event)"
      @treemapZoomToNode="$emit('treemap-zoom-to-node', $event)"
      @treemapRootToNode="$emit('treemap-root-to-node', $event)"
    />
    <v-alert v-else type="info" variant="tonal" class="mt-2">
      No purchase data available for chart.
    </v-alert>
  </v-card>

  <v-dialog v-model="expanded" fullscreen>
    <v-card>
      <v-toolbar flat :title="title">
        <v-spacer />
        <v-btn
          icon
          variant="plain"
          aria-label="Close chart"
          title="Close chart"
          @click="expanded = false"
        >
          <v-icon>mdi-close</v-icon>
        </v-btn>
      </v-toolbar>
      <v-chart
        :option="option"
        :style="{ height: 'calc(100vh - 64px)', cursor: clickable ? 'pointer' : undefined }"
        autoresize
        @click="$emit('chart-click', $event)"
        @treemapZoomToNode="$emit('treemap-zoom-to-node', $event)"
        @treemapRootToNode="$emit('treemap-root-to-node', $event)"
      />
    </v-card>
  </v-dialog>
</template>

<script setup>
import { ref } from 'vue'
import VChart from 'vue-echarts'

defineProps({
  title: {
    type: String,
    required: true
  },
  option: {
    type: Object,
    default: null
  },
  clickable: {
    type: Boolean,
    default: false
  }
})

defineEmits(['chart-click', 'treemap-zoom-to-node', 'treemap-root-to-node'])

const expanded = ref(false)
</script>

<style scoped>
.chart-card {
  position: relative;
}

.chart-card__expand {
  position: absolute;
  top: 4px;
  right: 4px;
  z-index: 1;
}
</style>
