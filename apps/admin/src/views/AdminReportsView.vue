<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import {
  ApiError,
  type AdminReportDetail,
  type AdminReportView,
  type PagedResult,
} from '@zqh/shared-types'
import { apiClient } from '@zqh/api-client'
import PageHeader from '../components/PageHeader.vue'
import PaginationBar from '../components/PaginationBar.vue'
import StatusTag from '../components/StatusTag.vue'

interface ReportQuery {
  page: number
  pageSize: number
  keyword?: string
  status?: string
  targetType?: string
  reason?: string
}

const query = reactive<ReportQuery>({ page: 1, pageSize: 20 })
const items = ref<AdminReportView[]>([])
const total = ref(0)
const loading = ref(false)

const detailVisible = ref(false)
const detail = ref<AdminReportDetail | null>(null)

const handleVisible = ref(false)
const handleTarget = ref<AdminReportView | null>(null)
const handleStatus = ref<'PROCESSING' | 'RESOLVED' | 'REJECTED'>('PROCESSING')
const handleNote = ref('')
const handleSaving = ref(false)

const STATUS_OPTIONS = [
  { value: 'PENDING', label: '待处理' },
  { value: 'PROCESSING', label: '处理中' },
  { value: 'RESOLVED', label: '已办结' },
  { value: 'REJECTED', label: '已驳回' },
] as const

const TARGET_LABELS: Record<string, string> = {
  POST: '动态',
  COMMENT: '评论',
  USER: '用户',
  ENTERPRISE: '企业',
  ARTICLE: '文章',
}

const REASON_LABELS: Record<string, string> = {
  SPAM: '垃圾广告',
  PORNOGRAPHY: '色情低俗',
  VIOLENCE: '暴力内容',
  PRIVACY: '侵犯隐私',
  FRAUD: '欺诈信息',
  OTHER: '其他',
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError || error instanceof Error ? error.message : fallback
}

function formatTime(value: string | null | undefined): string {
  return value ? value.slice(0, 16).replace('T', ' ') : '—'
}

async function loadReports(): Promise<void> {
  loading.value = true
  try {
    const params = new URLSearchParams({
      page: String(query.page),
      pageSize: String(query.pageSize),
    })
    if (query.keyword) params.set('keyword', query.keyword)
    if (query.status) params.set('status', query.status)
    if (query.targetType) params.set('targetType', query.targetType)
    if (query.reason) params.set('reason', query.reason)
    const result = await apiClient.get<PagedResult<AdminReportView>, PagedResult<AdminReportView>>(
      `/admin/reports?${params.toString()}`,
    )
    items.value = result.items
    total.value = result.total
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载举报列表失败'))
  } finally {
    loading.value = false
  }
}

function applyFilters(): void {
  query.page = 1
  void loadReports()
}

async function openDetail(row: AdminReportView): Promise<void> {
  try {
    detail.value = await apiClient.get<AdminReportDetail, AdminReportDetail>(
      `/admin/reports/${row.id}`,
    )
    detailVisible.value = true
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载举报详情失败'))
  }
}

function openHandle(row: AdminReportView): void {
  handleTarget.value = row
  handleStatus.value = row.status === 'PENDING' ? 'PROCESSING' : 'RESOLVED'
  handleNote.value = ''
  handleVisible.value = true
}

async function submitHandle(): Promise<void> {
  if (!handleTarget.value) return
  if (handleStatus.value !== 'PROCESSING' && !handleNote.value.trim()) {
    ElMessage.warning('办结或驳回必须填写处理说明')
    return
  }
  handleSaving.value = true
  try {
    await apiClient.post(`/admin/reports/${handleTarget.value.id}/handle`, {
      status: handleStatus.value,
      note: handleNote.value.trim() || undefined,
    })
    ElMessage.success('举报已处理')
    handleVisible.value = false
    await loadReports()
  } catch (error) {
    ElMessage.error(errorMessage(error, '处理举报失败'))
  } finally {
    handleSaving.value = false
  }
}

watch(
  () => [query.page, query.pageSize],
  () => void loadReports(),
)

onMounted(() => void loadReports())
</script>

<template>
  <div>
    <PageHeader
      title="举报管理"
      description="举报受理、办结与驳回；处理说明必填，按目标动态范围或本人举报过滤，操作写入审计日志"
    />

    <div class="admin-card">
      <div class="mb-4 flex flex-wrap items-end gap-3">
        <div class="w-full sm:w-48">
          <label class="mb-1 block text-xs text-ink-faint" for="report-keyword">关键词</label>
          <el-input
            id="report-keyword"
            v-model="query.keyword"
            placeholder="举报说明 / 处理说明"
            clearable
            @keyup.enter="applyFilters"
          />
        </div>
        <div class="w-full sm:w-32">
          <label class="mb-1 block text-xs text-ink-faint" for="report-status">状态</label>
          <el-select
            id="report-status"
            v-model="query.status"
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
        <div class="w-full sm:w-32">
          <label class="mb-1 block text-xs text-ink-faint" for="report-target">类型</label>
          <el-select
            id="report-target"
            v-model="query.targetType"
            placeholder="全部"
            clearable
            class="w-full"
            @change="applyFilters"
          >
            <el-option
              v-for="(label, value) in TARGET_LABELS"
              :key="value"
              :label="label"
              :value="value"
            />
          </el-select>
        </div>
        <div class="w-full sm:w-32">
          <label class="mb-1 block text-xs text-ink-faint" for="report-reason">原因</label>
          <el-select
            id="report-reason"
            v-model="query.reason"
            placeholder="全部"
            clearable
            class="w-full"
            @change="applyFilters"
          >
            <el-option
              v-for="(label, value) in REASON_LABELS"
              :key="value"
              :label="label"
              :value="value"
            />
          </el-select>
        </div>
        <el-button type="primary" @click="applyFilters">查询</el-button>
      </div>

      <div class="table-scroll">
        <el-table v-loading="loading" :data="items" row-key="id" stripe>
          <el-table-column label="举报对象" min-width="200">
            <template #default="{ row }: { row: AdminReportView }">
              {{ TARGET_LABELS[row.targetType] ?? row.targetType }} / {{ row.targetSummary ?? '—' }}
            </template>
          </el-table-column>
          <el-table-column label="原因 / 举报人" min-width="160">
            <template #default="{ row }: { row: AdminReportView }">
              {{ REASON_LABELS[row.reason] ?? row.reason }} / {{ row.reporterName ?? '—' }}
            </template>
          </el-table-column>
          <el-table-column label="举报说明" min-width="220">
            <template #default="{ row }: { row: AdminReportView }">
              {{ row.description ?? '—' }}
            </template>
          </el-table-column>
          <el-table-column label="状态" width="100">
            <template #default="{ row }: { row: AdminReportView }">
              <StatusTag :status="row.status" />
            </template>
          </el-table-column>
          <el-table-column label="处理人 / 时间" min-width="160">
            <template #default="{ row }: { row: AdminReportView }">
              {{ row.handlerName ?? '—' }} / {{ formatTime(row.handledAt ?? row.createdAt) }}
            </template>
          </el-table-column>
          <el-table-column label="操作" width="180" fixed="right">
            <template #default="{ row }: { row: AdminReportView }">
              <el-button link type="primary" @click="openDetail(row)">详情</el-button>
              <el-button
                v-if="row.status === 'PENDING' || row.status === 'PROCESSING'"
                link
                type="primary"
                @click="openHandle(row)"
              >
                处理
              </el-button>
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

    <el-drawer v-model="detailVisible" title="举报详情" size="min(520px, 94vw)">
      <template v-if="detail">
        <dl class="space-y-3 text-sm">
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">举报对象</dt>
            <dd>
              {{ TARGET_LABELS[detail.targetType] ?? detail.targetType }} /
              {{ detail.targetSummary ?? '—' }}
            </dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">原因 / 状态</dt>
            <dd>
              {{ REASON_LABELS[detail.reason] ?? detail.reason }}
              <StatusTag :status="detail.status" />
            </dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">举报人 / 时间</dt>
            <dd>{{ detail.reporterName ?? '—' }} / {{ formatTime(detail.createdAt) }}</dd>
          </div>
          <div v-if="detail.description" class="border-b border-line pb-2">
            <dt class="mb-1 text-ink-faint">举报说明</dt>
            <dd class="whitespace-pre-wrap">{{ detail.description }}</dd>
          </div>
          <div v-if="detail.handleNote" class="border-b border-line pb-2">
            <dt class="mb-1 text-ink-faint">处理说明</dt>
            <dd class="whitespace-pre-wrap">{{ detail.handleNote }}</dd>
          </div>
        </dl>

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

    <el-dialog v-model="handleVisible" title="处理举报" width="min(520px, 94vw)">
      <el-form label-position="top">
        <el-form-item label="处理结果">
          <el-select v-model="handleStatus" class="w-full">
            <el-option label="受理（进入处理中）" value="PROCESSING" />
            <el-option label="办结（确认违规）" value="RESOLVED" />
            <el-option label="驳回（举报不成立）" value="REJECTED" />
          </el-select>
        </el-form-item>
        <el-form-item
          :label="handleStatus === 'PROCESSING' ? '处理说明（可选）' : '处理说明（必填）'"
        >
          <el-input
            v-model="handleNote"
            type="textarea"
            :rows="4"
            maxlength="2000"
            placeholder="请说明处理依据与结论"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="handleVisible = false">取消</el-button>
        <el-button type="primary" :loading="handleSaving" @click="submitHandle">提交处理</el-button>
      </template>
    </el-dialog>
  </div>
</template>
