<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, RouterLink } from 'vue-router'
import EmptyState from '../components/EmptyState.vue'

const route = useRoute()
const name = computed(() => (route.meta.building as string) ?? '该功能')
</script>

<template>
  <div class="portal-container py-12">
    <div class="mx-auto max-w-2xl">
      <EmptyState
        :icon="name.slice(0, 1)"
        :title="`${name} · 建设中`"
        description="该模块正在建设中，将在后续阶段开放真实功能。当前不会展示任何模拟数据或无效按钮。"
      />
      <div class="portal-card mt-2">
        <h2 class="font-serif text-base font-medium">本栏目计划功能</h2>
        <ul class="mt-3 space-y-2 text-sm text-ink-soft">
          <li>· 列表、筛选与详情等公开页面</li>
          <li>· 经授权的内容发布与真实数据库写入</li>
          <li>· 后台审核、权限与审计日志</li>
        </ul>
      </div>
      <div class="mt-8 text-center">
        <RouterLink to="/" class="portal-btn-primary">返回首页</RouterLink>
      </div>
    </div>
  </div>
</template>
