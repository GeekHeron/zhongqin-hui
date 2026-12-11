<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  ApiError,
  type PagedResult,
  type VerificationRecordsView,
  type VerificationView,
} from '@zqh/shared-types'
import { apiClient } from '@zqh/api-client'
import PageHeader from '../components/PageHeader.vue'
import PaginationBar from '../components/PaginationBar.vue'
import StatusTag from '../components/StatusTag.vue'

interface VerificationQuery {
  page: number
  pageSize: number
  keyword?: string
  reviewStatus?: 'PENDING' | 'APPROVED' | 'REJECTED'
}

const query = reactive<VerificationQuery>({ page: 1, pageSize: 20 })
const items = ref<VerificationView[]>([])
const total = ref(0)
const loading = ref(false)

const detailVisible = ref(false)
const current = ref<VerificationView | null>(null)
const records = ref<VerificationRecordsView | null>(null)
const recordsLoading = ref(false)

const rejectVisible = ref(false)
const rejectTarget = ref<VerificationView | null>(null)
const rejectNote = ref('')
const rejectSaving = ref(false)

const STATUS_OPTIONS = [
  { value: 'PENDING', label: '待审核' },
  { value: 'APPROVED', label: '已通过' },
  { value: 'REJECTED', label: '已驳回' },
] as const

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError || error instanceof Error ? error.message : fallback
}

async function loadList(): Promise<void> {
  loading.value = true
  try {
    const params = new URLSearchParams({
      page: String(query.page),
      pageSize: String(query.pageSize),
    })
    if (query.keyword) params.set('keyword', query.keyword)
    if (query.reviewStatus) params.set('reviewStatus', query.reviewStatus)

    const result = await apiClient.get<
      PagedResult<VerificationView>,
      PagedResult<VerificationView>
    >(`/member-verifications?${params.toString()}`)
    items.value = result.items
    total.value = result.total
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载认证列表失败'))
  } finally {
    loading.value = false
  }
}

function applyFilters(): void {
  query.page = 1
  void loadList()
}

async function openDetail(row: VerificationView): Promise<void> {
  current.value = row
  records.value = null
  detailVisible.value = true
  recordsLoading.value = true
  try {
    records.value = await apiClient.get<VerificationRecordsView, VerificationRecordsView>(
      `/member-verifications/${row.id}/records`,
    )
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载审核轨迹失败'))
  } finally {
    recordsLoading.value = false
  }
}

async function approve(row: VerificationView): Promise<void> {
  try {
    await ElMessageBox.confirm(
      `确认通过 ${row.username} 的宗亲认证申请？通过后系统将授予“认证宗亲”角色。`,
      '审核确认',
      { confirmButtonText: '确认通过', cancelButtonText: '取消', type: 'success' },
    )
  } catch {
    ElMessage.info('已取消审核')
    return
  }

  try {
    await apiClient.post(`/member-verifications/${row.id}/approve`, {})
    ElMessage.success('认证已通过')
    await loadList()
  } catch (error) {
    ElMessage.error(errorMessage(error, '审核失败'))
  }
}

function openReject(row: VerificationView): void {
  rejectTarget.value = row
  rejectNote.value = ''
  rejectVisible.value = true
}

async function submitReject(): Promise<void> {
  if (!rejectTarget.value) return
  if (!rejectNote.value.trim()) {
    ElMessage.warning('请填写驳回原因')
    return
  }
  rejectSaving.value = true
  try {
    await apiClient.post(`/member-verifications/${rejectTarget.value.id}/reject`, {
      note: rejectNote.value.trim(),
    })
    ElMessage.success('认证已驳回')
    rejectVisible.value = false
    await loadList()
  } catch (error) {
    ElMessage.error(errorMessage(error, '驳回失败'))
  } finally {
    rejectSaving.value = false
  }
}

watch(
  () => [query.page, query.pageSize],
  () => void loadList(),
)

onMounted(() => void loadList())
</script>

<template>
  <div>
    <PageHeader
      title="宗亲认证管理"
      description="审核记录与审计日志同步留痕；通过后自动授予认证宗亲角色"
    />

    <div class="admin-card">
      <div class="mb-4 flex flex-wrap items-end gap-3">
        <div class="w-full sm:w-64">
          <label class="mb-1 block text-xs text-ink-faint" for="verification-keyword">关键词</label>
          <el-input
            id="verification-keyword"
            v-model="query.keyword"
            placeholder="用户名 / 实名"
            clearable
            @keyup.enter="applyFilters"
          />
        </div>
        <div class="w-full sm:w-40">
          <label class="mb-1 block text-xs text-ink-faint" for="verification-status"
            >审核状态</label
          >
          <el-select
            id="verification-status"
            v-model="query.reviewStatus"
            placeholder="全部状态"
            clearable
            class="w-full"
            @change="applyFilters"
          >
            <el-option
              v-for="option in STATUS_OPTIONS"
              :key="option.value"
              :label="option.label"
              :value="option.value"
            />
          </el-select>
        </div>
        <el-button type="primary" @click="applyFilters">查询</el-button>
      </div>

      <div class="table-scroll">
        <el-table v-loading="loading" :data="items" row-key="id" stripe>
          <el-table-column prop="username" label="申请用户" min-width="140" />
          <el-table-column prop="realName" label="实名" min-width="110" />
          <el-table-column label="姓氏" min-width="90">
            <template #default="{ row }: { row: VerificationView }">
              {{ row.surnameName ?? '—' }}
            </template>
          </el-table-column>
          <el-table-column prop="region" label="地区" min-width="180" />
          <el-table-column label="状态" width="100">
            <template #default="{ row }: { row: VerificationView }">
              <StatusTag :status="row.reviewStatus" />
            </template>
          </el-table-column>
          <el-table-column label="申请时间" min-width="160">
            <template #default="{ row }: { row: VerificationView }">
              <span class="text-xs text-ink-faint">{{
                row.createdAt.slice(0, 16).replace('T', ' ')
              }}</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="210" fixed="right">
            <template #default="{ row }: { row: VerificationView }">
              <el-button link type="primary" @click="openDetail(row)">详情</el-button>
              <template v-if="row.reviewStatus === 'PENDING'">
                <el-button link type="primary" @click="approve(row)">通过</el-button>
                <el-button link type="danger" @click="openReject(row)">驳回</el-button>
              </template>
              <span v-else class="text-xs text-ink-faint">已处理</span>
            </template>
          </el-table-column>
        </el-table>
      </div>

      <div class="mt-4">
        <PaginationBar
          v-model:page="query.page"
          v-model:page-size="query.pageSize"
          :total="total"
          :disabled="loading"
        />
      </div>
    </div>

    <el-drawer v-model="detailVisible" title="认证申请详情" size="min(520px, 92vw)">
      <template v-if="current">
        <dl class="space-y-3 text-sm">
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">申请用户</dt>
            <dd>{{ current.username }}</dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">实名</dt>
            <dd>{{ current.realName || '未填写' }}</dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">姓氏 / 地区</dt>
            <dd>{{ current.surnameName ?? '—' }} / {{ current.region || '—' }}</dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">审核状态</dt>
            <dd><StatusTag :status="current.reviewStatus" /></dd>
          </div>
          <div v-if="current.applyNote" class="border-b border-line pb-2">
            <dt class="mb-1 text-ink-faint">申请说明</dt>
            <dd class="whitespace-pre-wrap">{{ current.applyNote }}</dd>
          </div>
          <div v-if="current.reviewNote" class="border-b border-line pb-2">
            <dt class="mb-1 text-ink-faint">审核意见</dt>
            <dd class="whitespace-pre-wrap">{{ current.reviewNote }}</dd>
          </div>
        </dl>

        <h4 class="mt-6 font-serif text-base">审核轨迹</h4>
        <div v-loading="recordsLoading" class="mt-2 space-y-2 text-sm">
          <div
            v-for="record in records?.reviewRecords ?? []"
            :key="record.id"
            class="rounded-lg border border-line px-3 py-2"
          >
            <p class="font-medium">{{ record.action }}</p>
            <p class="mt-0.5 text-xs text-ink-faint">
              {{ record.reviewerName ?? '用户本人' }} · {{ record.fromStatus ?? '—' }} →
              {{ record.toStatus ?? '—' }} ·
              {{ record.createdAt.slice(0, 16).replace('T', ' ') }}
            </p>
            <p v-if="record.note" class="mt-1 text-xs text-ink-soft">{{ record.note }}</p>
          </div>
          <p v-if="!recordsLoading && !records?.reviewRecords.length" class="text-ink-faint">
            暂无审核轨迹
          </p>
        </div>

        <h4 class="mt-6 font-serif text-base">审计日志</h4>
        <div class="mt-2 space-y-2 text-sm">
          <div
            v-for="log in records?.auditLogs ?? []"
            :key="log.id"
            class="rounded-lg border border-line px-3 py-2"
          >
            <p class="font-medium">{{ log.action }}</p>
            <p class="mt-0.5 text-xs text-ink-faint">
              {{ log.actorName ?? '系统' }} · {{ log.result }} ·
              {{ log.createdAt.slice(0, 16).replace('T', ' ') }}
            </p>
            <p v-if="log.reason" class="mt-1 text-xs text-ink-soft">{{ log.reason }}</p>
          </div>
          <p v-if="!recordsLoading && !records?.auditLogs.length" class="text-ink-faint">
            暂无审计日志
          </p>
        </div>
      </template>
    </el-drawer>

    <el-dialog v-model="rejectVisible" title="驳回认证申请" width="min(480px, 92vw)">
      <p class="mb-3 text-sm text-ink-soft">
        用户：<span class="font-medium">{{ rejectTarget?.username }}</span>
      </p>
      <label class="mb-1 block text-xs text-ink-faint" for="reject-note">驳回原因（必填）</label>
      <el-input
        id="reject-note"
        v-model="rejectNote"
        type="textarea"
        :rows="4"
        placeholder="请说明材料不足或与事实不符的具体原因"
      />
      <template #footer>
        <el-button @click="rejectVisible = false">取消</el-button>
        <el-button type="danger" :loading="rejectSaving" @click="submitReject">确认驳回</el-button>
      </template>
    </el-dialog>
  </div>
</template>
