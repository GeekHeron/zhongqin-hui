<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ status: string }>()

const STATUS_MAP: Record<string, { label: string; className: string }> = {
  DRAFT: { label: '草稿', className: 'bg-warm-ivory text-ink-faint' },
  PENDING: { label: '待审核', className: 'bg-warning/10 text-warning' },
  PUBLISHED: { label: '已发布', className: 'bg-success/10 text-success' },
  ACTIVE: { label: '启用', className: 'bg-success/10 text-success' },
  HIDDEN: { label: '已隐藏', className: 'bg-warm-ivory text-ink-faint' },
  REJECTED: { label: '已驳回', className: 'bg-danger/10 text-danger' },
  DELETED: { label: '已删除', className: 'bg-danger/10 text-danger' },
  UNVERIFIED: { label: '待核实', className: 'bg-warning/10 text-warning' },
  VERIFIED: { label: '已核实', className: 'bg-success/10 text-success' },
  MEMBERS_ONLY: { label: '仅成员可见', className: 'bg-info/10 text-info' },
  PRIVATE: { label: '私密', className: 'bg-warning/10 text-warning' },
}

const view = computed(
  () =>
    STATUS_MAP[props.status] ?? { label: props.status, className: 'bg-warm-ivory text-ink-soft' },
)
</script>

<template>
  <span class="portal-badge" :class="view.className">{{ view.label }}</span>
</template>
