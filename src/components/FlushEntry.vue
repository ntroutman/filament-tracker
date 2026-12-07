<template>
  <div>
    <v-card class="mb-6">
      <v-card-title>Add Flush Volume Data</v-card-title>
      <v-card-text>
        <v-form @submit.prevent="addFlushData" v-if="store.activeFilaments.length >= 2">
          <v-row>
            <v-col cols="12" md="6">
              <FilamentSelect v-model="fromId" label="FROM filament" clearable required />
            </v-col>
            <v-col cols="12" md="6">
              <FilamentSelect v-model="toId" label="TO filament" clearable required />
            </v-col>
          </v-row>
          <v-row>
            <v-col cols="12" md="6">
              <v-text-field
                v-model="volume"
                type="number"
                step="0.1"
                label="Flush volume (ml)"
                required
              ></v-text-field>
            </v-col>
            <v-col cols="12" md="6">
              <v-select
                v-model="retraction"
                :items="retractionOptions"
                label="Retraction"
                required
              ></v-select>
            </v-col>
          </v-row>
          <v-btn type="submit" color="primary">Add Flush Data</v-btn>
        </v-form>
        
        <v-alert v-else type="info" variant="tonal">
          Add at least 2 filaments to the catalog first.
        </v-alert>
      </v-card-text>
    </v-card>
    
    <v-data-table
      v-if="store.activeFlushData.length"
      :headers="headers"
      :items="flushDataWithFilaments"
      :items-per-page="25"
      class="elevation-1"
    >
      <template v-slot:item.from="{ item }">
        <FilamentSwatch :filament="item.from" />
      </template>

      <template v-slot:item.to="{ item }">
        <FilamentSwatch :filament="item.to" />
      </template>
      
      <template v-slot:item.actions="{ item }">
        <v-btn @click="openEditDialog(item)" icon size="xsmall" variant="flat">
          <v-icon>mdi-pencil</v-icon>
        </v-btn>
      </template>
    </v-data-table>
    
    <!-- Edit Flush Data Dialog -->
    <v-dialog v-model="showEditDialog" max-width="500px">
      <v-card>
        <v-card-title>Edit Flush Volume</v-card-title>
        <v-card-text>
          <div class="mb-4">
            <strong>Sample ID:</strong> {{ editData.sampleId }}
          </div>
          
          <v-row>
            <v-col cols="12" md="6">
              <FilamentSelect v-model="editData.fromId" label="FROM filament" required />
            </v-col>
            <v-col cols="12" md="6">
              <FilamentSelect v-model="editData.toId" label="TO filament" required />
            </v-col>
          </v-row>
          <v-row>
            <v-col cols="12" md="6">
              <v-text-field
                v-model="editData.volume"
                type="number"
                step="0.1"
                label="Flush volume (ml)"
                required
              ></v-text-field>
            </v-col>
            <v-col cols="12" md="6">
              <v-select
                v-model="editData.retraction"
                :items="retractionOptions"
                label="Retraction"
                required
              ></v-select>
            </v-col>
          </v-row>
        </v-card-text>
        <v-card-actions>
          <v-spacer></v-spacer>
          <v-btn @click="showEditDialog = false">Cancel</v-btn>
          <v-btn @click="saveEdit" color="primary">Save Changes</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { store } from '../stores/filamentStore.js'
import FilamentSwatch from './FilamentSwatch.vue'
import FilamentSelect from './FilamentSelect.vue'

const fromId = ref(null)
const toId = ref(null)
const volume = ref('')
const retraction = ref('Long (18mm)')

const showEditDialog = ref(false)
const editData = ref({
  sampleId: null,
  fromId: null,
  toId: null,
  volume: '',
  retraction: 'Long (18mm)'
})

const retractionOptions = [
  { title: 'Standard', value: 'Standard' },
  { title: 'Long (18mm)', value: 'Long (18mm)' }
]

const headers = [
  { title: 'Sample ID', key: 'sampleId' },
  { title: 'From', key: 'from' },
  { title: 'To', key: 'to' },
  { title: 'Volume (ml)', key: 'volume' },
  { title: 'Retraction', key: 'retraction' },
  { title: 'Actions', key: 'actions', sortable: false }
]

const flushDataWithFilaments = computed(() => {
  let filtered = store.activeFlushData
  
  // Filter by FROM filament if selected
  if (fromId.value) {
    filtered = filtered.filter(entry => entry.fromId === fromId.value)
  }
  
  // Filter by TO filament if selected
  if (toId.value) {
    filtered = filtered.filter(entry => entry.toId === toId.value)
  }
  
  return filtered.map(entry => ({
    sampleId: entry.sampleId,
    from: store.getFilamentById(entry.fromId),
    to: store.getFilamentById(entry.toId),
    volume: entry.volume,
    retraction: entry.retraction
  }))
})

function addFlushData() {
  const sampleId = store.addFlushData(fromId.value, toId.value, volume.value, retraction.value)
  alert(`Sample added! Write ID #${sampleId} on your physical sample.`)
  fromId.value = toId.value = null
  volume.value = ''
  retraction.value = 'Long (18mm)'
}

function openEditDialog(item) {
  // Find the original flush data entry
  const flushEntry = store.flushData.find(f => f.sampleId === item.sampleId)
  if (flushEntry) {
    editData.value = {
      sampleId: flushEntry.sampleId,
      fromId: flushEntry.fromId,
      toId: flushEntry.toId,
      volume: flushEntry.volume,
      retraction: flushEntry.retraction
    }
    showEditDialog.value = true
  }
}

function saveEdit() {
  store.editFlushData(
    editData.value.sampleId,
    editData.value.fromId,
    editData.value.toId,
    editData.value.volume,
    editData.value.retraction
  )
  showEditDialog.value = false
}

</script>
