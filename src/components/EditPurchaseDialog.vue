<template>
  <v-dialog v-model="visible" max-width="400px">
    <v-card>
      <v-card-title>Edit Purchase</v-card-title>
      <v-card-text>
        <v-text-field
          v-model="form.date"
          label="Date"
          type="date"
          required
        ></v-text-field>
        <v-text-field
          v-model="form.rolls"
          label="Number of Rolls"
          type="number"
          min="1"
          required
        ></v-text-field>
        <v-text-field
          v-model="form.price"
          label="Total Price"
          type="number"
          step="0.01"
          min="0"
          prefix="$"
          required
        ></v-text-field>
      </v-card-text>
      <v-card-actions>
        <v-spacer></v-spacer>
        <v-btn @click="visible = false">Cancel</v-btn>
        <v-btn @click="save" color="primary">Save</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup>
import { ref, watch } from 'vue'

const props = defineProps({
  modelValue: Boolean,
  purchase: Object
})

const emit = defineEmits(['update:modelValue', 'save'])

const visible = ref(false)
const form = ref({ date: '', rolls: 1, price: 0 })

watch(() => props.modelValue, (val) => {
  visible.value = val
  if (val && props.purchase) {
    form.value = {
      date: props.purchase.date,
      rolls: props.purchase.rolls,
      price: props.purchase.price
    }
  }
})

watch(visible, (val) => {
  if (val !== props.modelValue) {
    emit('update:modelValue', val)
  }
})

function save() {
  emit('save', {
    purchase: props.purchase,
    date: form.value.date,
    rolls: form.value.rolls,
    price: form.value.price
  })
  visible.value = false
}
</script>
