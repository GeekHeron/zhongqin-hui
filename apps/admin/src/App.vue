<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import AdminLayout from './layouts/AdminLayout.vue'

const route = useRoute()
const isLogin = computed(() => route.meta.public === true)
</script>

<template>
  <AdminLayout v-if="!isLogin">
    <RouterView />
  </AdminLayout>
  <RouterView v-else />
</template>
