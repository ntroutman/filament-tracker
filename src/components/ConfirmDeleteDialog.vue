<template>
  <v-dialog v-model="visible" max-width="400px">
    <v-card>
      <v-card-title>{{ title }}</v-card-title>
      <v-card-text>
        <slot></slot>
      </v-card-text>
      <v-card-actions>
        <v-spacer></v-spacer>
        <v-btn @click="visible = false">Cancel</v-btn>
        <v-btn @click="$emit('confirm')" color="error">Delete</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup>
import { ref, watch } from 'vue'

const props = defineProps({
  modelValue: Boolean,
  title: {
    type: String,
    default: 'Confirm Delete'
  }
})

const emit = defineEmits(['update:modelValue', 'confirm'])

const visible = ref(false)

watch(() => props.modelValue, (val) => {
  visible.value = val
})

watch(visible, (val) => {
  if (val !== props.modelValue) {
    emit('update:modelValue', val)
  }
})
</script>
