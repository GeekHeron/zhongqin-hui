<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  ApiError,
  type AdminOrganizationApplicationDetail,
  type ApplicationView,
  type PagedResult,
} from '@zqh/shared-types'
import { apiClient } from '@zqh/api-client'
import PageHeader from '../components/PageHeader.vue'
import PaginationBar from '../components/PaginationBar.vue'
import StatusTag from '../components/StatusTag.vue'

interface ApplicationQuery {
  page: number
  pageSize: number
  keyword?: string
  reviewStatus?: 'PENDING' | 'APPROVED' | 'REJECTED'
}

const query = reactive<ApplicationQuery>({ page: 1, pageSize: 20 })
const items = ref<ApplicationView[]>([])
const total = ref(0)
const loading = ref(false)

const detailVisible = ref(false)
const detail = ref<AdminOrganizationApplicationDetail | null>(null)

const rejectVisible = ref(false)
const rejectTarget = ref<ApplicationView | null>(null)
const rejectNote = ref('')
const rejectSaving = ref(false)

const STATUS_OPTIONS = [
  { value: 'PENDING', label: '待审核' },
  { value: 'APPROVED', label: '已通过' },
  { value: 'REJECTED', label: '已驳回' },
] as const

const ORG_TYPE_LABELS: Record<string, string> = {
  NATIONAL: '全国总会',
  PROVINCIAL: '省级分会',
  CITY: '市级分会',
  COUNTY: '县级分会',
  BRANCH: '分支组织',
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError || error instanceof Error ? error.message : fallback
}

function formatTime(value: string | null | undefined): string {
  return value ? value.slice(0, 16).replace('T', ' ') : '—'
}

async function loadApplications(): Promise<void> {
  loading.value = true
  try {
    const params = new URLSearchParams({
      page: String(query.page),
      pageSize: String(query.pageSize),
    })
    if (query.keyword) params.set('keyword', query.keyword)
    if (query.reviewStatus) params.set('reviewStatus', query.reviewStatus)

    const result = await apiClient.get<PagedResult<ApplicationView>, PagedResult<ApplicationView>>(
      `/organizations/admin/applications?${params.toString()}`,
    )
    items.value = result.items
    total.value = result.total
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载入驻申请失败'))
  } finally {
    loading.value = false
  }
}

function applyFilters(): void {
  query.page = 1
  void loadApplications()
}

async function openDetail(row: ApplicationView): Promise<void> {
  try {
    detail.value = await apiClient.get<
      AdminOrganizationApplicationDetail,
      AdminOrganizationApplicationDetail
    >(`/organizations/admin/applications/${row.id}`)
    detailVisible.value = true
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载申请详情失败'))
  }
}

async function approve(row: ApplicationView): Promise<void> {
  try {
    await ElMessageBox.confirm(
      `确认通过「${row.desiredName}」的入驻申请？通过后系统将自动创建组织并指定申请人为负责人。`,
      '审核确认',
      { confirmButtonText: '确认通过', cancelButtonText: '取消', type: 'success' },
    )
  } catch {
    ElMessage.info('已取消审核')
    return
  }
  try {
    await apiClient.post(`/organizations/admin/applications/${row.id}/approve`, {})
    ElMessage.success('入驻申请已通过')
    await loadApplications()
  } catch (error) {
    ElMessage.error(errorMessage(error, '审核失败'))
  }
}

function openReject(row: ApplicationView): void {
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
    await apiClient.post(`/organizations/admin/applications/${rejectTarget.value.id}/reject`, {
      note: rejectNote.value.trim(),
    })
    ElMessage.success('入驻申请已驳回')
    rejectVisible.value = false
    await loadApplications()
  } catch (error) {
    ElMessage.error(errorMessage(error, '驳回失败'))
  } finally {
    rejectSaving.value = false
  }
}

watch(
  () => [query.page, query.pageSize],
  () => void loadApplications(),
)

onMounted(() => void loadApplications())
</script>

<template>
  <div>
    <PageHeader
      title="组织入驻审核"
      description="审核记录与审计日志同步留痕；通过后自动创建组织并指定申请人负责人"
    />

    <div class="admin-card">
      <div class="mb-4 flex flex-wrap items-end gap-3">
        <div class="w-full sm:w-64">
          <label class="mb-1 block text-xs text-ink-faint" for="application-keyword">关键词</label>
          <el-input
            id="application-keyword"
            v-model="query.keyword"
            placeholder="拟入驻名称 / 申请人 / 负责人"
            clearable
            @keyup.enter="applyFilters"
          />
        </div>
        <div class="w-full sm:w-36">
          <label class="mb-1 block text-xs text-ink-faint" for="application-status">审核状态</label>
          <el-select
            id="application-status"
            v-model="query.reviewStatus"
            placeholder="全部"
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
          <el-table-column prop="desiredName" label="拟入驻名称" min-width="170" />
          <el-table-column prop="applicantName" label="申请人" min-width="130" />
          <el-table-column label="组织类型" width="120">
            <template #default="{ row }: { row: ApplicationView }">
              {{ ORG_TYPE_LABELS[row.orgType] ?? row.orgType }}
            </template>
          </el-table-column>
          <el-table-column prop="region" label="地区" min-width="180" />
          <el-table-column label="状态" width="100">
            <template #default="{ row }: { row: ApplicationView }">
              <StatusTag :status="row.reviewStatus" />
            </template>
          </el-table-column>
          <el-table-column label="申请时间" min-width="150">
            <template #default="{ row }: { row: ApplicationView }">
              <span class="text-xs text-ink-faint">{{ formatTime(row.createdAt) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="210" fixed="right">
            <template #default="{ row }: { row: ApplicationView }">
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

    <el-drawer v-model="detailVisible" title="入驻申请详情" size="min(560px, 94vw)">
      <template v-if="detail">
        <dl class="space-y-3 text-sm">
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">拟入驻名称</dt>
            <dd>{{ detail.desiredName }}</dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">申请人</dt>
            <dd>{{ detail.applicantName }}</dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">类型 / 地区</dt>
            <dd>{{ ORG_TYPE_LABELS[detail.orgType] ?? detail.orgType }} / {{ detail.region }}</dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">负责人</dt>
            <dd>{{ detail.leaderName ?? '—' }}</dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">审核状态</dt>
            <dd><StatusTag :status="detail.reviewStatus" /></dd>
          </div>
          <div v-if="detail.description" class="border-b border-line pb-2">
            <dt class="mb-1 text-ink-faint">申请说明</dt>
            <dd class="whitespace-pre-wrap">{{ detail.description }}</dd>
          </div>
          <div v-if="detail.reviewNote" class="border-b border-line pb-2">
            <dt class="mb-1 text-ink-faint">审核意见</dt>
            <dd class="whitespace-pre-wrap">{{ detail.reviewNote }}</dd>
          </div>
        </dl>

        <h4 class="mt-6 font-serif text-base">审核轨迹</h4>
        <ul class="mt-2 space-y-2 text-sm">
          <li
            v-for="record in detail.reviewRecords"
            :key="record.id"
            class="rounded-lg border border-line px-3 py-2"
          >
            <p class="font-medium">{{ record.action }}</p>
            <p class="mt-0.5 text-xs text-ink-faint">
              {{ record.reviewerName ?? '申请人' }} · {{ record.fromStatus ?? '—' }} →
              {{ record.toStatus ?? '—' }} · {{ formatTime(record.createdAt) }}
            </p>
            <p v-if="record.note" class="mt-1 text-xs text-ink-soft">{{ record.note }}</p>
          </li>
          <li v-if="!detail.reviewRecords.length" class="text-ink-faint">暂无审核轨迹</li>
        </ul>

        <h4 class="mt-6 font-serif text-base">审计日志</h4>
        <ul class="mt-2 space-y-2 text-sm">
          <li
            v-for="log in detail.auditLogs"
            :key="log.id"
            class="rounded-lg border border-line px-3 py-2"
          >
            <p class="font-medium">{{ log.action }}</p>
            <p class="mt-0.5 text-xs text-ink-faint">
              {{ log.actorName ?? '系统' }} · {{ log.result }} · {{ formatTime(log.createdAt) }}
            </p>
            <p v-if="log.reason" class="mt-1 text-xs text-ink-soft">{{ log.reason }}</p>
          </li>
          <li v-if="!detail.auditLogs.length" class="text-ink-faint">暂无审计日志</li>
        </ul>
      </template>
    </el-drawer>

    <el-dialog v-model="rejectVisible" title="驳回入驻申请" width="min(480px, 92vw)">
      <p class="mb-3 text-sm text-ink-soft">
        申请：<span class="font-medium">{{ rejectTarget?.desiredName }}</span>
      </p>
      <label class="mb-1 block text-xs text-ink-faint" for="org-reject-note"
        >驳回原因（必填）</label
      >
      <el-input
        id="org-reject-note"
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
