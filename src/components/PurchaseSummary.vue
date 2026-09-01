<template>
  <div>
    <PurchaseFilterBar />
    <h2>Purchases</h2>
    
    <!-- Stats Cards -->
    <v-row class="mb-6">
      <v-col cols="12" md="2">
        <v-card class="text-center pa-4 h-100 d-flex flex-column justify-center">
          <div class="text-h4">{{ totalPurchases }}</div>
          <div class="text-caption">Total Purchases</div>
        </v-card>
      </v-col>
      <v-col cols="12" md="2">
        <v-card class="text-center pa-4 h-100 d-flex flex-column justify-center">
          <div class="text-h4">{{ totalRolls }}</div>
          <div class="text-caption">Total Rolls</div>
        </v-card>
      </v-col>
      <v-col cols="12" md="2">
        <v-card class="text-center pa-4 h-100 d-flex flex-column justify-center">
          <div class="text-h4">${{ avgCostPerRoll.toFixed(2) }}</div>
          <div class="text-caption">Avg Cost/Roll</div>
        </v-card>
      </v-col>
      <v-col cols="12" md="3">
        <v-card class="text-center pa-4 h-100 d-flex flex-column justify-center">
          <div class="text-h4 text-no-wrap">${{ totalSpent.toFixed(2) }}</div>
          <div class="text-caption">Total Spent</div>
        </v-card>
      </v-col>
      <v-col cols="12" md="3">
        <v-card class="text-center pa-4 h-100 d-flex flex-column justify-center">
          <div class="d-flex justify-center">
            <FilamentSwatch v-if="mostPurchasedFilament" :filament="mostPurchasedFilament" />
            <div v-else class="text-body-2">No purchases yet</div>
          </div>
          <div class="text-caption">Most Purchased</div>
        </v-card>
      </v-col>
    </v-row>

    <PurchaseCharts />

    <!-- All Purchases Table -->
    <v-data-table
      v-if="filteredPurchases.length"
      :headers="headers"
      :items="filteredPurchases"
      :items-per-page="25"
      class="elevation-1"
    >
      <template v-slot:item.filament="{ item }">
        <FilamentSwatch :filament="item.filament" />
      </template>
      <template v-slot:item.date="{ item }">
        {{ formatDate(item.date) }}
      </template>
      <template v-slot:item.price="{ item }">
        ${{ item.price.toFixed(2) }}
      </template>
      <template v-slot:item.costPerRoll="{ item }">
        ${{ (item.price / item.rolls).toFixed(2) }}
      </template>
      <template v-slot:item.actions="{ item }">
        <v-btn @click="editPurchase(item)" icon size="xsmall" variant="plain" color="primary" class="mr-1">
          <v-icon>mdi-pencil</v-icon>
        </v-btn>
        <v-btn @click="confirmDeletePurchase(item)" icon size="xsmall" variant="plain" color="error">
          <v-icon>mdi-delete</v-icon>
        </v-btn>
      </template>
    </v-data-table>
    
    <v-alert v-else type="info" variant="tonal">
      {{ hasActiveFilters ? 'No purchases match the current filters.' : 'No purchases recorded yet.' }}
    </v-alert>
    
    <ConfirmDeleteDialog v-model="showDeleteDialog" title="Confirm Delete Purchase" @confirm="deletePurchase">
      <p>Delete this purchase?</p>
      <div v-if="deleteData.purchase" class="mb-2">
        <FilamentSwatch :filament="deleteData.purchase.filament" />
      </div>
      <p><strong>Date:</strong> {{ deleteData.purchase ? formatDate(deleteData.purchase.date) : '' }}</p>
      <p><strong>Rolls:</strong> {{ deleteData.purchase?.rolls }}</p>
      <p><strong>Price:</strong> ${{ deleteData.purchase?.price.toFixed(2) }}</p>
    </ConfirmDeleteDialog>
    
    <EditPurchaseDialog
      v-model="showEditDialog"
      :purchase="editData.purchase"
      @save="saveEditPurchase"
    />
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { store } from '../stores/filamentStore.js'
import FilamentSwatch from './FilamentSwatch.vue'
import EditPurchaseDialog from './EditPurchaseDialog.vue'
import ConfirmDeleteDialog from './ConfirmDeleteDialog.vue'
import PurchaseCharts from './PurchaseCharts.vue'
import PurchaseFilterBar from './PurchaseFilterBar.vue'
import { formatDate } from '../composables/useFormatting.js'
import { allPurchases, filterPurchases } from '../composables/usePurchases.js'
import { hasActiveFilters } from '../composables/usePurchaseFilters.js'

const showDeleteDialog = ref(false)
const showEditDialog = ref(false)
const deleteData = ref({
  purchase: null
})
const editData = ref({
  purchase: null
})

const headers = [
  { title: 'Filament', key: 'filament' },
  { title: 'Date', key: 'date' },
  { title: 'Rolls', key: 'rolls' },
  { title: 'Price', key: 'price' },
  { title: 'Cost/Roll', key: 'costPerRoll' },
  { title: 'Actions', key: 'actions', sortable: false }
]

const filteredPurchases = computed(() =>
  [...filterPurchases(allPurchases.value)].sort((a, b) => new Date(b.date) - new Date(a.date))
)

const totalPurchases = computed(() => filteredPurchases.value.length)

const totalRolls = computed(() =>
  filteredPurchases.value.reduce((sum, p) => sum + p.rolls, 0)
)

const totalSpent = computed(() =>
  filteredPurchases.value.reduce((sum, p) => sum + p.price, 0)
)

const avgCostPerRoll = computed(() => 
  totalRolls.value > 0 ? totalSpent.value / totalRolls.value : 0
)

const mostPurchasedFilament = computed(() => {
  const filamentRolls = {}
  filteredPurchases.value.forEach(purchase => {
    const id = purchase.filament.id
    filamentRolls[id] = (filamentRolls[id] || 0) + purchase.rolls
  })

  const rollCounts = Object.values(filamentRolls)
  if (rollCounts.length === 0) return null

  const maxRolls = Math.max(...rollCounts)
  if (maxRolls === 0) return null

  const mostPurchasedId = Object.keys(filamentRolls).find(id => filamentRolls[id] === maxRolls)
  return store.getFilamentById(parseInt(mostPurchasedId) || mostPurchasedId)
})

function editPurchase(purchase) {
  editData.value = { purchase }
  showEditDialog.value = true
}

function saveEditPurchase({ purchase, date, rolls, price }) {
  store.editPurchase(purchase.filament.id, purchase.id, date, rolls, price)
}

function confirmDeletePurchase(purchase) {
  deleteData.value = { purchase }
  showDeleteDialog.value = true
}

function deletePurchase() {
  const purchase = deleteData.value.purchase
  store.deletePurchase(purchase.filament.id, purchase.id)
  showDeleteDialog.value = false
}
</script>
