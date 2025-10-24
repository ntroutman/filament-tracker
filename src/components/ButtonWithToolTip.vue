<template>

  <v-btn :color :size :variant :class>
      <v-tooltip
          :location
          activator="parent"
          :color="color"
      >  <span>{{ tip }}</span> </v-tooltip>
    <v-icon :icon />
  </v-btn>
</template>

<script>
export default {
  props: ["tip", "icon", "color", "size", "variant", "class", "location"],
};
</script>
