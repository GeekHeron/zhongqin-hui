<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import EmptyState from '../components/EmptyState.vue'
import PageHeader from '../components/PageHeader.vue'

const route = useRoute()
const title = computed(() => (route.meta.title as string) ?? '该功能')
const group = computed(() => (route.meta.group as string) ?? '系统')
</script>

<template>
  <div>
    <PageHeader :title="title" :description="`所属分组：${group}`" />
    <div class="admin-card">
      <EmptyState
        title="该管理模块将在后续阶段接入真实 API"
        description="当前不展示任何模拟数据，也没有无效操作按钮"
      />
    </div>
  </div>
</template>
