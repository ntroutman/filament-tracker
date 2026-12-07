<template>
  <div>
    <buy-soon @select="filament => openDetailsDialog(filament)" />

    <!-- Filament Browse Card -->
    <v-card class="mb-6">
      <v-card-title>Browse Filament</v-card-title>
      <v-card-text>
        <v-form @submit.prevent="addFilament">
          <v-row>
            <v-col cols="12" md="3">
              <v-combobox
                  v-model="brand"
                  :items="uniqueBrands"
                  label="Brand (e.g., Bambu, Elegoo)"
                  required
                  autocomplete="off"
                  clearable
              ></v-combobox>
            </v-col>
            <v-col cols="12" md="3">
              <v-combobox
                  v-model="type"
                  :items="uniqueTypes"
                  label="Type (e.g., PLA Basic, PETG)"
                  required
                  autocomplete="off"
                  clearable
              ></v-combobox>
            </v-col>
            <v-col cols="12" md="3">
              <v-combobox
                  v-model="color"
                  :items="uniqueColors"
                  label="Color"
                  required
                  autocomplete="off"
                  clearable
              ></v-combobox>
            </v-col>
            <v-col cols="12" md="3">
              <v-text-field
                  v-model="hexColor"
                  label="Hex Color"
                  type="color"
                  required
              ></v-text-field>
            </v-col>
          </v-row>
          <v-btn type="submit" color="primary" :disabled="!brand || !type || !color">Add Filament</v-btn>
        </v-form>
      </v-card-text>
    </v-card>

    <!-- Filament List Table -->
    <v-data-table
        v-if="store.filaments.length"
        :headers="headers"
        :items="filteredFilaments"
        :items-per-page="25"
        class="elevation-1"
    >
      <template v-slot:top>
        <div class="d-flex align-center flex-wrap ga-2 pa-2">
          <v-menu :close-on-content-click="false">
            <template v-slot:activator="{ props }">
              <v-btn v-bind="props" size="small" variant="text" prepend-icon="mdi-filter-variant"
                     append-icon="mdi-menu-down">Quick filters</v-btn>
            </template>
            <v-list density="compact">
              <v-list-item v-for="f in QUICK_FILTERS" :key="f.key" :title="f.label"
                           @click="toggleQuickFilter(f.key)">
                <template v-slot:prepend>
                  <v-icon :icon="activeQuickFilters.includes(f.key) ? 'mdi-checkbox-marked' : 'mdi-checkbox-blank-outline'" />
                </template>
              </v-list-item>
            </v-list>
          </v-menu>
          <v-chip v-for="f in activeQuickFilterDefs" :key="f.key" size="small" closable
                  @click:close="toggleQuickFilter(f.key)">{{ f.label }}</v-chip>
          <v-spacer />
          <span v-if="filteredFilaments.length !== sourceFilaments.length" class="text-caption text-medium-emphasis">
            {{ filteredFilaments.length }} of {{ sourceFilaments.length }}
          </span>
        </div>
      </template>

      <template v-slot:item.color="{ item }">
        <div style="display: flex; align-items: center; gap: 8px;">
          <div
              :style="{
        backgroundColor: item.hexColor,
        width: '20px',
        height: '20px',
        borderRadius: '4px',
        border: '1px solid #ccc',
        flexShrink: 0
      }"
          />
          <div>{{ item.color }}</div>
          <v-tooltip v-if="item.noRestock" text="Don't restock" location="top">
            <template v-slot:activator="{ props }">
              <v-icon v-bind="props" icon="mdi-cart-off" size="small" class="text-medium-emphasis" />
            </template>
          </v-tooltip>
        </div>
      </template>

      <template v-slot:item.sealed="{ item }">
        <span v-if="item.sealed === null" class="text-medium-emphasis">
          &mdash;
          <v-btn icon="mdi-plus" size="x-small" variant="text" @click="store.setStock(item.id, 1, null)" />
        </span>
        <div v-else class="d-flex align-center">
          <v-btn icon="mdi-minus" size="x-small" variant="text" :disabled="item.sealed === 0"
                 @click="store.setStock(item.id, item.sealed - 1, item.stock.open)" />
          <span class="mx-1">{{ item.sealed }}</span>
          <v-btn icon="mdi-plus" size="x-small" variant="text"
                 @click="store.setStock(item.id, item.sealed + 1, item.stock.open)" />
        </div>
      </template>

      <template v-slot:item.stockKey="{ item }">
        <div class="d-flex align-center">
          <v-menu>
            <template v-slot:activator="{ props }">
              <v-btn v-bind="props" size="small" variant="text">{{ openLabel(item) }}</v-btn>
            </template>
            <v-list density="compact">
              <v-list-item v-for="s in OPEN_STATES" :key="s.value" :title="s.title"
                           @click="setOpen(item, s.value)" />
              <v-list-item title="None" @click="setOpen(item, null)" />
            </v-list>
          </v-menu>
          <button-with-tool-tip v-if="item.sealed > 0" @click="store.openNextRoll(item.id)" tip="Open next roll"
                                icon="mdi-package-variant" size="xsmall" variant="plain" />
        </div>
      </template>
      
      <template v-slot:item.cardPrinted="{ item }">
        <div class="d-flex align-center">
          <v-btn :icon="item.cardPrinted ? 'mdi-checkbox-marked' : 'mdi-checkbox-blank-outline'"
                 size="x-small" variant="text" :color="item.cardPrinted ? 'success' : undefined"
                 @click="store.setCardPrinted(item.id, !item.cardPrinted)" />
          <button-with-tool-tip @click="openCardDialog(item)" tip="Download card" icon="mdi-download"
                                size="xsmall" variant="plain" />
        </div>
      </template>

      <template v-slot:item.actions="{ item }">
        <button-with-tool-tip v-if="item.deletedAt" @click="store.restoreFilament(item.id)" tip="Restore" icon="mdi-restore"
                              size="xsmall" variant="plain" color="primary" />
        <template v-else>
        <button-with-tool-tip @click="openDetailsDialog(item)" tip="Details" icon="mdi-eye" size="xsmall" variant="plain" class="mr-2" />
        <button-with-tool-tip @click="openPurchaseDialog(item)" tip="Add Purchase" icon="mdi-plus" size="xsmall" variant="plain" color="primary" />
        </template>
      </template>
    </v-data-table>

    <v-alert v-else type="info" variant="tonal">
      No filaments added yet. Add your first filament above.
    </v-alert>
    
    <!-- Filament Details Dialog -->
    <v-dialog v-model="showDetailsDialog" max-width="700px">
      <v-card>
        <v-card-title class="d-flex justify-space-between align-center">
          <span>{{ detailsData.brand }} {{ detailsData.type }} - {{ detailsData.color }}</span>
          <v-btn @click="toggleEditMode" icon variant="text">
            <v-icon>{{ isEditMode ? 'mdi-eye' : 'mdi-pencil' }}</v-icon>
          </v-btn>
        </v-card-title>
        
        <v-card-text>
          <v-row>
            <!-- Filament Info Section -->
            <v-col cols="12" sm="7">
              <v-row v-if="isEditMode" dense>
                <v-col cols="12" sm="6">
                  <v-text-field v-model="detailsData.brand" label="Brand" density="compact" required></v-text-field>
                </v-col>
                <v-col cols="12" sm="6">
                  <v-text-field v-model="detailsData.type" label="Type" density="compact" required></v-text-field>
                </v-col>
                <v-col cols="12" sm="6">
                  <v-text-field v-model="detailsData.color" label="Color" density="compact" required></v-text-field>
                </v-col>
                <v-col cols="12" sm="6">
                  <v-text-field v-model="detailsData.hexColor" label="Hex Color" type="color" density="compact" required></v-text-field>
                </v-col>
              </v-row>

              <div v-else class="d-flex align-center ga-4">
                <div :style="{ backgroundColor: detailsData.hexColor, width: '48px', height: '48px', borderRadius: '6px', border: '1px solid #ccc', flexShrink: 0 }"></div>
                <div>
                  <div class="text-h6">{{ detailsData.brand }} {{ detailsData.type }}</div>
                  <div class="text-subtitle-1 text-medium-emphasis">{{ detailsData.color }}</div>
                </div>
              </div>
            </v-col>

            <!-- Stock Section: edits save immediately, independent of edit mode -->
            <v-col cols="12" sm="5">
              <v-sheet border rounded class="pa-3">
                <div class="d-flex align-center justify-space-between mb-2">
                  <span class="text-overline">Stock</span>
                  <span v-if="!detailsStock" class="text-caption text-medium-emphasis">Not tracked</span>
                </div>

                <div class="d-flex align-center justify-space-between">
                  <span class="text-body-2">Sealed rolls</span>
                  <div class="d-flex align-center">
                    <v-btn icon="mdi-minus" size="x-small" variant="text" :disabled="!detailsStock?.sealed"
                           @click="setDetailsSealed(detailsStock.sealed - 1)" />
                    <span class="mx-2 text-body-1">{{ detailsStock?.sealed ?? 0 }}</span>
                    <v-btn icon="mdi-plus" size="x-small" variant="text"
                           @click="setDetailsSealed((detailsStock?.sealed ?? 0) + 1)" />
                  </div>
                </div>

                <div class="d-flex align-center ga-1 mt-2">
                  <v-select
                    label="Open roll"
                    :items="DETAILS_OPEN_ITEMS"
                    :model-value="detailsStock?.open ?? NO_OPEN_ROLL"
                    @update:model-value="setDetailsOpen"
                    density="compact"
                    variant="outlined"
                    hide-details
                  ></v-select>
                  <button-with-tool-tip v-if="detailsStock?.sealed > 0" @click="store.openNextRoll(detailsData.id)"
                                        tip="Open next roll" icon="mdi-package-variant" size="small" variant="plain" />
                </div>

                <v-switch
                  label="Don't restock"
                  color="primary"
                  density="compact"
                  hide-details
                  class="mt-1"
                  :model-value="detailsData.noRestock"
                  @update:model-value="setDetailsNoRestock"
                ></v-switch>
              </v-sheet>
            </v-col>
          </v-row>

          <!-- Purchases Section -->
          <v-divider class="my-4"></v-divider>
          <div class="d-flex justify-space-between align-center mb-3">
            <h3>Purchase History</h3>
            <v-btn @click="openPurchaseDialog(detailsData)" color="primary" size="small">
              <v-icon left>mdi-plus</v-icon>
              Add Purchase
            </v-btn>
          </div>
          
          <v-data-table
            v-if="detailsData.purchases?.length"
            :headers="purchaseHeaders"
            :items="detailsData.purchases"
            :items-per-page="5"
            class="elevation-1"
          >
            <template v-slot:item.date="{ item }">
              {{ formatDate(item.date) }}
            </template>
            <template v-slot:item.price="{ item }">
              ${{ item.price.toFixed(2) }}
            </template>
            <template v-slot:item.actions="{ item }">
              <v-btn @click="editPurchase(item)" icon size="small" variant="outlined" color="primary" class="mr-1">
                <v-icon>mdi-pencil</v-icon>
              </v-btn>
              <v-btn @click="confirmDeletePurchase(item)" icon size="small" variant="outlined" color="error">
                <v-icon>mdi-delete</v-icon>
              </v-btn>
            </template>
          </v-data-table>
          
          <v-alert v-else type="info" variant="tonal" class="mt-2">
            No purchases recorded yet.
          </v-alert>
          
          <!-- Summary -->
          <v-divider class="my-4"></v-divider>
          <div class="d-flex justify-space-around text-center">
            <div>
              <div class="text-h6">{{ totalRolls }}</div>
              <div class="text-caption">Total Rolls</div>
            </div>
            <div>
              <div class="text-h6">${{ totalSpent.toFixed(2) }}</div>
              <div class="text-caption">Total Spent</div>
            </div>
            <div>
              <div class="text-h6">{{ detailsData.purchases?.length || 0 }}</div>
              <div class="text-caption">Purchases</div>
            </div>
          </div>
        </v-card-text>
        
        <v-card-actions>
          <v-btn v-if="!isEditMode" @click="confirmDelete(store.getFilamentById(detailsData.id))" color="error" variant="text" prepend-icon="mdi-delete">Delete filament</v-btn>
          <v-spacer></v-spacer>
          <v-btn @click="showDetailsDialog = false">Close</v-btn>
          <v-btn v-if="isEditMode" @click="saveEdit" color="primary">Save Changes</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
    
    <ConfirmDeleteDialog v-model="showDeleteDialog" title="Confirm Delete" @confirm="deleteFilament">
      <p>Delete "{{ deleteData.filament?.brand }} {{ deleteData.filament?.type }} - {{ deleteData.filament?.color }}"?</p>
      <p v-if="deleteData.flushCount > 0">
        Its {{ deleteData.flushCount }} flush data entries will be hidden too.
      </p>
      <p class="text-medium-emphasis">You can restore it from Quick filters → Deleted.</p>
    </ConfirmDeleteDialog>
    
    <!-- Add Purchase Dialog -->
    <v-dialog v-model="showPurchaseDialog" max-width="400px">
      <v-card>
        <v-card-title>Add Purchase</v-card-title>
        <v-card-text>
          <div class="mb-4">
            <strong>{{ purchaseData.filament?.brand }} {{ purchaseData.filament?.type }} - {{ purchaseData.filament?.color }}</strong>
          </div>
          
          <v-text-field
            v-model="purchaseData.date"
            type="date"
            label="Purchase Date"
            required
            class="mb-4"
          ></v-text-field>
          
          <v-text-field
            v-model="purchaseData.rolls"
            type="number"
            min="1"
            label="Number of Rolls"
            required
            class="mb-4"
          ></v-text-field>
          
          <v-text-field
            v-model="purchaseData.price"
            type="number"
            step="0.01"
            label="Total Price"
            required
          ></v-text-field>
        </v-card-text>
        <v-card-actions>
          <v-spacer></v-spacer>
          <v-btn @click="showPurchaseDialog = false">Cancel</v-btn>
          <v-btn @click="savePurchase" color="primary">Save</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
    
    <ConfirmDeleteDialog v-model="showDeletePurchaseDialog" title="Confirm Delete Purchase" @confirm="deletePurchase">
      <p>Delete this purchase?</p>
      <p><strong>Date:</strong> {{ deletePurchaseData.purchase ? formatDate(deletePurchaseData.purchase.date) : '' }}</p>
      <p><strong>Rolls:</strong> {{ deletePurchaseData.purchase?.rolls }}</p>
      <p><strong>Price:</strong> ${{ deletePurchaseData.purchase?.price.toFixed(2) }}</p>
    </ConfirmDeleteDialog>

    <EditPurchaseDialog
      v-model="showEditPurchaseDialog"
      :purchase="editPurchaseData.purchase"
      @save="saveEditPurchase"
    />

    <CardDialog v-model="showCardDialog" :filament="cardFilament" />
  </div>
</template>

<script setup>
import {computed, ref} from 'vue'
import {store} from '../stores/filamentStore.js'
import ButtonWithToolTip from "@/components/ButtonWithToolTip.vue";
import BuySoon from "@/components/BuySoon.vue";
import EditPurchaseDialog from "@/components/EditPurchaseDialog.vue";
import ConfirmDeleteDialog from "@/components/ConfirmDeleteDialog.vue";
import CardDialog from "@/components/CardDialog.vue";
import { OPEN_STATES, stockSortKey } from '../composables/useStock.js'
import { formatDate, getLocalDateString } from '../composables/useFormatting.js'

const brand = ref(null)
const type = ref(null)
const color = ref(null)
const hexColor = ref('#000000')

const showDetailsDialog = ref(false)
const isEditMode = ref(false)
const detailsData = ref({
  id: '',
  brand: '',
  type: '',
  color: '',
  hexColor: '#000000',
  noRestock: false,
  purchases: []
})

const purchaseHeaders = [
  { title: 'Date', key: 'date' },
  { title: 'Rolls', key: 'rolls' },
  { title: 'Price', key: 'price' },
  { title: 'Actions', key: 'actions', sortable: false }
]

const totalRolls = computed(() => 
  detailsData.value.purchases?.reduce((sum, p) => sum + p.rolls, 0) || 0
)

const totalSpent = computed(() => 
  detailsData.value.purchases?.reduce((sum, p) => sum + p.price, 0) || 0
)

const showDeleteDialog = ref(false)
const deleteData = ref({
  filament: null,
  flushCount: 0
})

const showPurchaseDialog = ref(false)
const purchaseData = ref({
  filament: null,
  date: getLocalDateString(),
  rolls: 1,
  price: ''
})

const showDeletePurchaseDialog = ref(false)
const deletePurchaseData = ref({
  purchase: null
})

const showEditPurchaseDialog = ref(false)
const showCardDialog = ref(false)
const cardFilament = ref(null)
const editPurchaseData = ref({
  purchase: null
})

const headers = [
  {title: 'Brand', key: 'brand'},
  {title: 'Type', key: 'type'},
  {title: 'Color', key: 'color', sortable: true},
  {title: 'Sealed', key: 'sealed'},
  {title: 'Open roll', key: 'stockKey'},
  {title: 'Card', key: 'cardPrinted'},
  {title: 'Rolls', key: 'totalRolls', sortable: true},
  {title: 'Actions', key: 'actions', sortable: false}
]

const hasStock = (f) => !!f.stock && (f.stock.sealed > 0 || (f.stock.open !== null && f.stock.open !== 'empty'))

// Filters in the same group are mutually exclusive; turning one on turns the others off.
const QUICK_FILTERS = [
  { key: 'noCard', label: 'No card printed', test: (f) => !f.cardPrinted },
  { key: 'noPurchases', label: 'No purchases', test: (f) => !f.purchases?.length },
  { key: 'inStock', label: 'In stock', group: 'stock', test: hasStock },
  { key: 'outOfStock', label: 'Out of stock', group: 'stock', test: (f) => !hasStock(f) },
  { key: 'noRestock', label: "Don't restock", test: (f) => !!f.noRestock },
  { key: 'noFlush', label: 'No flush data', test: (f, ctx) => !ctx.flushedIds.has(f.id) },
  // Swaps the table to deleted filaments instead of narrowing the live ones.
  { key: 'deleted', label: 'Deleted', test: () => true }
]

const activeQuickFilters = ref([])

const activeQuickFilterDefs = computed(() =>
  QUICK_FILTERS.filter(f => activeQuickFilters.value.includes(f.key))
)

function toggleQuickFilter(key) {
  if (activeQuickFilters.value.includes(key)) {
    activeQuickFilters.value = activeQuickFilters.value.filter(k => k !== key)
    return
  }
  const group = QUICK_FILTERS.find(f => f.key === key).group
  const keep = activeQuickFilters.value.filter(k => !group || QUICK_FILTERS.find(f => f.key === k).group !== group)
  activeQuickFilters.value = [...keep, key]
}

const flushedIds = computed(() => {
  const ids = new Set()
  for (const f of store.flushData) {
    ids.add(f.fromId)
    ids.add(f.toId)
  }
  return ids
})

const showDeleted = computed(() => activeQuickFilters.value.includes('deleted'))

const sourceFilaments = computed(() =>
  showDeleted.value ? store.filaments.filter(f => f.deletedAt) : store.activeFilaments
)

const filteredFilaments = computed(() => {
  let filtered = sourceFilaments.value

  if (brand.value) {
    filtered = filtered.filter(entry => entry.brand.toLowerCase().includes(brand.value.toLowerCase()))
  }

  if (type.value) {
    filtered = filtered.filter(entry => entry.type.toLowerCase().includes(type.value.toLowerCase()))
  }

  if (color.value) {
    filtered = filtered.filter(entry => entry.color.toLowerCase().includes(color.value.toLowerCase()))
  }

  if (activeQuickFilterDefs.value.length) {
    const ctx = { flushedIds: flushedIds.value }
    filtered = filtered.filter(entry => activeQuickFilterDefs.value.every(f => f.test(entry, ctx)))
  }

  // Add computed totalRolls property for sorting
  return filtered.map(filament => ({
    ...filament,
    sealed: filament.stock ? filament.stock.sealed : null,
    stockKey: stockSortKey(filament),
    totalRolls: filament.purchases?.reduce((sum, p) => sum + p.rolls, 0) || 0
  }))
})

const uniqueBrands = computed(() => 
  [...new Set(store.activeFilaments.map(f => f.brand))].sort()
)

const uniqueTypes = computed(() => 
  [...new Set(store.activeFilaments.map(f => f.type))].sort()
)

const uniqueColors = computed(() => 
  [...new Set(store.activeFilaments.map(f => f.color))].sort()
)

function addFilament() {
  if (!brand.value || !type.value || !color.value) return
  const filamentId = store.addFilament(brand.value, type.value, color.value, hexColor.value)
  brand.value = type.value = color.value = null
  hexColor.value = '#000000'
  
  // Open details dialog for the newly added filament
  const newFilament = store.getFilamentById(filamentId)
  if (newFilament) {
    openDetailsDialog(newFilament)
  }
}

function openDetailsDialog(filament) {
  detailsData.value = {
    id: filament.id,
    brand: filament.brand,
    type: filament.type,
    color: filament.color,
    hexColor: filament.hexColor,
    noRestock: Boolean(filament.noRestock),
    purchases: [...(filament.purchases || [])]
  }
  isEditMode.value = false
  showDetailsDialog.value = true
}

function openLabel(item) {
  if (!item.stock) return '\u2014'
  const state = OPEN_STATES.find(s => s.value === item.stock.open)
  return state ? state.title : 'None'
}

function openCardDialog(item) {
  cardFilament.value = store.getFilamentById(item.id)
  showCardDialog.value = true
}

function setOpen(item, value) {
  store.setStock(item.id, item.stock ? item.stock.sealed : 0, value)
}

// v-select treats a null item value as "nothing selected", so "no open roll" needs a stand-in.
const NO_OPEN_ROLL = 'none'
const DETAILS_OPEN_ITEMS = [...OPEN_STATES, { value: NO_OPEN_ROLL, title: 'None' }]

// Read from the store, not detailsData, so table-row stock edits and the dialog stay in sync.
const detailsStock = computed(() => store.getFilamentById(detailsData.value.id)?.stock)

function setDetailsSealed(sealed) {
  store.setStock(detailsData.value.id, sealed, detailsStock.value?.open ?? null)
}

function setDetailsOpen(value) {
  store.setStock(detailsData.value.id, detailsStock.value?.sealed ?? 0, value === NO_OPEN_ROLL ? null : value)
}

function setDetailsNoRestock(value) {
  detailsData.value.noRestock = Boolean(value)
  store.setNoRestock(detailsData.value.id, value)
}

function toggleEditMode() {
  isEditMode.value = !isEditMode.value
}

function saveEdit() {
  store.editFilament(
    detailsData.value.id,
    detailsData.value.brand,
    detailsData.value.type,
    detailsData.value.color,
    detailsData.value.hexColor
  )
  isEditMode.value = false
  // Refresh the dialog data
  const updatedFilament = store.getFilamentById(detailsData.value.id)
  if (updatedFilament) {
    detailsData.value = {
      ...detailsData.value,
      brand: updatedFilament.brand,
      type: updatedFilament.type,
      color: updatedFilament.color,
      hexColor: updatedFilament.hexColor
    }
  }
}

function confirmDelete(filament) {
  const flushCount = store.activeFlushData.filter(f => f.fromId === filament.id || f.toId === filament.id).length
  deleteData.value = {
    filament,
    flushCount
  }
  showDeleteDialog.value = true
}

function deleteFilament() {
  store.deleteFilament(deleteData.value.filament.id)
  showDeleteDialog.value = false
  showDetailsDialog.value = false
}

function openPurchaseDialog(item) {
  const filament = store.getFilamentById(item.id)
  purchaseData.value = {
    filament,
    date: getLocalDateString(),
    rolls: 1,
    price: ''
  }
  showPurchaseDialog.value = true
}

function savePurchase() {
  store.addPurchase(
    purchaseData.value.filament.id,
    purchaseData.value.date,
    purchaseData.value.rolls,
    purchaseData.value.price
  )

  // Refresh the details dialog data
  const updatedFilament = store.getFilamentById(detailsData.value.id)
  if (updatedFilament) {
    detailsData.value.purchases = [...updatedFilament.purchases]
  }
  showPurchaseDialog.value = false
}

function confirmDeletePurchase(purchase) {
  deletePurchaseData.value = { purchase }
  showDeletePurchaseDialog.value = true
}

function deletePurchase() {
  store.deletePurchase(detailsData.value.id, deletePurchaseData.value.purchase.id)
  
  // Refresh the details dialog data
  const updatedFilament = store.getFilamentById(detailsData.value.id)
  if (updatedFilament) {
    detailsData.value.purchases = [...updatedFilament.purchases]
  }
  showDeletePurchaseDialog.value = false
}

function editPurchase(purchase) {
  editPurchaseData.value = { purchase }
  showEditPurchaseDialog.value = true
}

function saveEditPurchase({ purchase, date, rolls, price }) {
  store.editPurchase(detailsData.value.id, purchase.id, date, rolls, price)

  const updatedFilament = store.getFilamentById(detailsData.value.id)
  if (updatedFilament) {
    detailsData.value.purchases = [...updatedFilament.purchases]
  }
}


</script>
