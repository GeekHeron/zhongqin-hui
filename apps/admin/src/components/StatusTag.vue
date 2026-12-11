<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ status: string }>()

const STATUS_MAP: Record<string, { label: string; className: string }> = {
  DRAFT: { label: '草稿', className: 'bg-warm-ivory text-ink-faint' },
  PENDING: { label: '待审核', className: 'bg-warning/10 text-warning' },
  PUBLISHED: { label: '已发布', className: 'bg-success/10 text-success' },
  CLOSED: { label: '已关闭', className: 'bg-warm-ivory text-ink-faint' },
  ACTIVE: { label: '启用', className: 'bg-success/10 text-success' },
  DISABLED: { label: '停用', className: 'bg-danger/10 text-danger' },
  INACTIVE: { label: '停用', className: 'bg-danger/10 text-danger' },
  APPROVED: { label: '已通过', className: 'bg-success/10 text-success' },
  HIDDEN: { label: '已隐藏', className: 'bg-warm-ivory text-ink-faint' },
  NONE: { label: '未认证', className: 'bg-warm-ivory text-ink-faint' },
  REJECTED: { label: '已驳回', className: 'bg-danger/10 text-danger' },
  UNVERIFIED: { label: '待核实', className: 'bg-warning/10 text-warning' },
  VERIFIED: { label: '已核实', className: 'bg-success/10 text-success' },
  ONGOING: { label: '进行中', className: 'bg-warning/10 text-warning' },
  FINISHED: { label: '已结束', className: 'bg-warm-ivory text-ink-faint' },
  CANCELLED: { label: '已取消', className: 'bg-warm-ivory text-ink-faint' },
  CONFIRMED: { label: '已确认', className: 'bg-success/10 text-success' },
  DELETED: { label: '已删除', className: 'bg-warm-ivory text-ink-faint' },
  PROCESSING: { label: '处理中', className: 'bg-warning/10 text-warning' },
  RESOLVED: { label: '已办结', className: 'bg-success/10 text-success' },
  READ: { label: '已读', className: 'bg-success/10 text-success' },
  UNREAD: { label: '未读', className: 'bg-warning/10 text-warning' },
}

const view = computed(
  () =>
    STATUS_MAP[props.status] ?? { label: props.status, className: 'bg-warm-ivory text-ink-soft' },
)
</script>

<template>
  <span
    class="inline-flex items-center rounded-full px-2 py-px text-[11px] font-medium"
    :class="view.className"
  >
    {{ view.label }}
  </span>
</template>
