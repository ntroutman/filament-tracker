<template>
  <v-app>
    <v-app-bar color="primary" dark>
      <v-app-bar-title>Filament Flush Volume Tracker</v-app-bar-title>
      <v-spacer></v-spacer>
      <input
        ref="csvInput"
        type="file"
        accept=".csv,.json"
        @change="importData"
        style="display: none"
      >
      <v-btn @click="$refs.csvInput.click()" variant="outlined" class="mr-2">
        <v-icon left>mdi-upload</v-icon>
        Import Data
      </v-btn>
      <v-btn @click="store.exportData()" variant="outlined">
        <v-icon left>mdi-download</v-icon>
        Export Data
      </v-btn>
    </v-app-bar>
    
    <v-main>
      <v-container>
        <v-tabs v-model="currentView" color="primary" class="mb-6">
          <v-tab value="catalog">Filament Catalog</v-tab>
          <v-tab value="entry">Flush Volumes</v-tab>
          <v-tab value="pivot">Flush Table</v-tab>
          <v-tab value="purchases">Purchases</v-tab>
        </v-tabs>
        
        <v-window v-model="currentView">
          <v-window-item value="catalog">
            <FilamentCatalog />
          </v-window-item>
          <v-window-item value="entry">
            <FlushEntry />
          </v-window-item>
          <v-window-item value="pivot">
            <PivotTable />
          </v-window-item>
          <v-window-item value="purchases">
            <PurchaseSummary />
          </v-window-item>
        </v-window>
      </v-container>
    </v-main>
  </v-app>
</template>

<script setup>
import { ref, watch, onMounted, onUnmounted } from 'vue'
import { store } from './stores/filamentStore.js'
import FilamentCatalog from './components/FilamentCatalog.vue'
import FlushEntry from './components/FlushEntry.vue'
import PivotTable from './components/PivotTable.vue'
import PurchaseSummary from './components/PurchaseSummary.vue'

const validViews = ['catalog', 'entry', 'pivot', 'purchases']

function viewFromHash() {
  const view = window.location.hash.replace(/^#/, '')
  return validViews.includes(view) ? view : 'catalog'
}

const currentView = ref(viewFromHash())
const csvInput = ref(null)

// Reflect tab changes in the URL without stacking history entries per click.
watch(currentView, (view) => {
  if (viewFromHash() !== view) {
    window.history.replaceState(null, '', `#${view}`)
  }
})

// Follow back/forward and links pasted into an already-open tab.
function syncViewFromHash() {
  currentView.value = viewFromHash()
}

onMounted(() => window.addEventListener('hashchange', syncViewFromHash))
onUnmounted(() => window.removeEventListener('hashchange', syncViewFromHash))

function importData(event) {
  const file = event.target.files[0]
  if (file) {
    const reader = new FileReader()
    reader.onload = (e) => {
      const content = e.target.result
      if (file.name.endsWith('.json')) {
        store.importJSON(content)
      } else {
        store.importCSV(content)
      }
    }
    reader.readAsText(file)
  }
}
</script>
