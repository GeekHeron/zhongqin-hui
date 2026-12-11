<script setup lang="ts">
import { RouterLink } from 'vue-router'
</script>

<template>
  <div class="portal-container py-24 text-center">
    <p class="font-serif text-6xl text-china">404</p>
    <h1 class="mt-4 font-serif text-2xl">页面不存在</h1>
    <p class="mt-2 text-ink-soft">您访问的页面可能已被移除或尚未开放。</p>
    <RouterLink
      to="/"
      class="mt-8 inline-block rounded-lg bg-china px-6 py-3 text-sm text-white hover:bg-china-dark"
    >
      返回首页
    </RouterLink>
  </div>
</template>
