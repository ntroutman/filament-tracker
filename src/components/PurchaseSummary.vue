<template>
  <div>
    <h2>Purchases</h2>
    
    <!-- Stats Cards -->
    <v-row class="mb-6">
      <v-col cols="12" md="2">
        <v-card class="text-center pa-4">
          <div class="text-h4">{{ totalPurchases }}</div>
          <div class="text-caption">Total Purchases</div>
        </v-card>
      </v-col>
      <v-col cols="12" md="2">
        <v-card class="text-center pa-4">
          <div class="text-h4">{{ totalRolls }}</div>
          <div class="text-caption">Total Rolls</div>
        </v-card>
      </v-col>
      <v-col cols="12" md="2">
        <v-card class="text-center pa-4">
          <div class="text-h4">${{ totalSpent.toFixed(2) }}</div>
          <div class="text-caption">Total Spent</div>
        </v-card>
      </v-col>
      <v-col cols="12" md="2">
        <v-card class="text-center pa-4">
          <div class="text-h4">${{ avgCostPerRoll.toFixed(2) }}</div>
          <div class="text-caption">Avg Cost/Roll</div>
        </v-card>
      </v-col>
      <v-col cols="12" md="4">
        <v-card class="pa-4">
          <div class="text-caption mb-2">Most Purchased</div>
          <FilamentSwatch v-if="mostPurchasedFilament" :filament="mostPurchasedFilament" />
          <div v-else class="text-body-2">No purchases yet</div>
        </v-card>
      </v-col>
    </v-row>
    
    <!-- All Purchases Table -->
    <v-data-table
      v-if="allPurchases.length"
      :headers="headers"
      :items="allPurchases"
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
      No purchases recorded yet.
    </v-alert>
    
    <!-- Delete Purchase Confirmation Dialog -->
    <v-dialog v-model="showDeleteDialog" max-width="400px">
      <v-card>
        <v-card-title>Confirm Delete Purchase</v-card-title>
        <v-card-text>
          <p>Delete this purchase?</p>
          <div v-if="deleteData.purchase" class="mb-2">
            <FilamentSwatch :filament="deleteData.purchase.filament" />
          </div>
          <p><strong>Date:</strong> {{ deleteData.purchase ? formatDate(deleteData.purchase.date) : '' }}</p>
          <p><strong>Rolls:</strong> {{ deleteData.purchase?.rolls }}</p>
          <p><strong>Price:</strong> ${{ deleteData.purchase?.price.toFixed(2) }}</p>
        </v-card-text>
        <v-card-actions>
          <v-spacer></v-spacer>
          <v-btn @click="showDeleteDialog = false">Cancel</v-btn>
          <v-btn @click="deletePurchase" color="error">Delete</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
    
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

const allPurchases = computed(() => {
  const purchases = []
  store.filaments.forEach(filament => {
    if (filament.purchases) {
      filament.purchases.forEach(purchase => {
        purchases.push({
          ...purchase,
          filament: filament
        })
      })
    }
  })
  return purchases.sort((a, b) => new Date(b.date) - new Date(a.date))
})

const totalPurchases = computed(() => allPurchases.value.length)

const totalRolls = computed(() => 
  allPurchases.value.reduce((sum, p) => sum + p.rolls, 0)
)

const totalSpent = computed(() => 
  allPurchases.value.reduce((sum, p) => sum + p.price, 0)
)

const avgCostPerRoll = computed(() => 
  totalRolls.value > 0 ? totalSpent.value / totalRolls.value : 0
)

const mostPurchasedFilament = computed(() => {
  const filamentRolls = {}
  allPurchases.value.forEach(purchase => {
    const id = purchase.filament.id
    filamentRolls[id] = (filamentRolls[id] || 0) + purchase.rolls
  })
  
  const maxRolls = Math.max(...Object.values(filamentRolls))
  console.log("maxRolls:", maxRolls)
  if (maxRolls === 0) return null
  
  const mostPurchasedId = Object.keys(filamentRolls).find(id => filamentRolls[id] === maxRolls)
  console.log("mostPurchasedId:", mostPurchasedId, store.getFilamentById(mostPurchasedId))
  return store.getFilamentById(parseInt(mostPurchasedId) || mostPurchasedId)
})

function formatDate(dateString) {
  const [year, month, day] = dateString.split('-')
  return new Date(year, month - 1, day).toLocaleDateString()
}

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
