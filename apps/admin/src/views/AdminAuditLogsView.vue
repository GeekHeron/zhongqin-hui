<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { ApiError, type AdminAuditLogView, type PagedResult } from '@zqh/shared-types'
import { apiClient } from '@zqh/api-client'
import PageHeader from '../components/PageHeader.vue'
import PaginationBar from '../components/PaginationBar.vue'
import StatusTag from '../components/StatusTag.vue'

interface AuditQuery {
  page: number
  pageSize: number
  keyword?: string
  module?: string
  actorName?: string
  result?: string
  startDate?: string
  endDate?: string
}

const query = reactive<AuditQuery>({ page: 1, pageSize: 20 })
const items = ref<AdminAuditLogView[]>([])
const total = ref(0)
const loading = ref(false)
const detailVisible = ref(false)
const detail = ref<AdminAuditLogView | null>(null)

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError || error instanceof Error ? error.message : fallback
}

function formatTime(value: string | null | undefined): string {
  return value ? value.slice(0, 19).replace('T', ' ') : '—'
}

function json(value: unknown): string {
  return value === undefined || value === null ? '—' : JSON.stringify(value, null, 2)
}

async function loadLogs(): Promise<void> {
  loading.value = true
  try {
    const params = new URLSearchParams({
      page: String(query.page),
      pageSize: String(query.pageSize),
    })
    if (query.keyword) params.set('keyword', query.keyword)
    if (query.module) params.set('module', query.module)
    if (query.actorName) params.set('actorName', query.actorName)
    if (query.result) params.set('result', query.result)
    if (query.startDate) params.set('startDate', new Date(query.startDate).toISOString())
    if (query.endDate) params.set('endDate', new Date(query.endDate).toISOString())
    const result = await apiClient.get<
      PagedResult<AdminAuditLogView>,
      PagedResult<AdminAuditLogView>
    >(`/admin/audit-logs?${params.toString()}`)
    items.value = result.items
    total.value = result.total
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载操作日志失败'))
  } finally {
    loading.value = false
  }
}

function applyFilters(): void {
  query.page = 1
  void loadLogs()
}

async function openDetail(row: AdminAuditLogView): Promise<void> {
  try {
    detail.value = await apiClient.get<AdminAuditLogView, AdminAuditLogView>(
      `/admin/audit-logs/${row.id}`,
    )
    detailVisible.value = true
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载日志详情失败'))
  }
}

watch(
  () => [query.page, query.pageSize],
  () => void loadLogs(),
)

onMounted(() => void loadLogs())
</script>

<template>
  <div>
    <PageHeader
      title="操作日志"
      description="全站管理操作审计记录，只读取证；不支持编辑或删除，确保追溯链完整"
    />

    <div class="admin-card">
      <div class="mb-4 flex flex-wrap items-end gap-3">
        <div class="w-full sm:w-48">
          <label class="mb-1 block text-xs text-ink-faint" for="audit-keyword">关键词</label>
          <el-input
            id="audit-keyword"
            v-model="query.keyword"
            placeholder="动作 / 模块 / 原因"
            clearable
            @keyup.enter="applyFilters"
          />
        </div>
        <div class="w-full sm:w-32">
          <label class="mb-1 block text-xs text-ink-faint" for="audit-module">模块</label>
          <el-input
            id="audit-module"
            v-model="query.module"
            placeholder="如：user"
            clearable
            @keyup.enter="applyFilters"
          />
        </div>
        <div class="w-full sm:w-36">
          <label class="mb-1 block text-xs text-ink-faint" for="audit-actor">操作人</label>
          <el-input
            id="audit-actor"
            v-model="query.actorName"
            placeholder="用户名"
            clearable
            @keyup.enter="applyFilters"
          />
        </div>
        <div class="w-full sm:w-32">
          <label class="mb-1 block text-xs text-ink-faint" for="audit-result">结果</label>
          <el-select
            id="audit-result"
            v-model="query.result"
            placeholder="全部"
            clearable
            class="w-full"
            @change="applyFilters"
          >
            <el-option label="成功" value="SUCCESS" />
            <el-option label="失败" value="FAILED" />
          </el-select>
        </div>
        <div class="w-full sm:w-44">
          <label class="mb-1 block text-xs text-ink-faint" for="audit-start">起始时间</label>
          <el-input
            id="audit-start"
            v-model="query.startDate"
            placeholder="2026-12-01T00:00:00+08:00"
            clearable
          />
        </div>
        <div class="w-full sm:w-44">
          <label class="mb-1 block text-xs text-ink-faint" for="audit-end">结束时间</label>
          <el-input
            id="audit-end"
            v-model="query.endDate"
            placeholder="2026-12-02T00:00:00+08:00"
            clearable
          />
        </div>
        <el-button type="primary" @click="applyFilters">查询</el-button>
      </div>

      <div class="table-scroll">
        <el-table v-loading="loading" :data="items" row-key="id" stripe>
          <el-table-column label="时间" min-width="170">
            <template #default="{ row }: { row: AdminAuditLogView }">
              <span class="text-xs text-ink-faint">{{ formatTime(row.createdAt) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="操作人" min-width="130">
            <template #default="{ row }: { row: AdminAuditLogView }">
              {{ row.actorName ?? '系统' }}
            </template>
          </el-table-column>
          <el-table-column label="模块 / 动作" min-width="200">
            <template #default="{ row }: { row: AdminAuditLogView }">
              <span class="font-medium">{{ row.action }}</span>
              <span class="ml-2 text-xs text-ink-faint">{{ row.module }}</span>
            </template>
          </el-table-column>
          <el-table-column label="目标" min-width="170">
            <template #default="{ row }: { row: AdminAuditLogView }">
              {{ row.targetType ?? '—' }} / {{ row.targetId ?? '—' }}
            </template>
          </el-table-column>
          <el-table-column label="结果" width="100">
            <template #default="{ row }: { row: AdminAuditLogView }">
              <StatusTag :status="row.result === 'SUCCESS' ? 'VERIFIED' : 'REJECTED'" />
            </template>
          </el-table-column>
          <el-table-column label="操作" width="90" fixed="right">
            <template #default="{ row }: { row: AdminAuditLogView }">
              <el-button link type="primary" @click="openDetail(row)">详情</el-button>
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

    <el-drawer v-model="detailVisible" title="操作日志详情" size="min(640px, 94vw)">
      <template v-if="detail">
        <dl class="space-y-3 text-sm">
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">动作 / 模块</dt>
            <dd>{{ detail.action }} / {{ detail.module }}</dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">操作人</dt>
            <dd>{{ detail.actorName ?? '系统' }}（{{ detail.actorId ?? '—' }}）</dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">目标</dt>
            <dd>{{ detail.targetType ?? '—' }} / {{ detail.targetId ?? '—' }}</dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">IP / 时间</dt>
            <dd>{{ detail.ip ?? '—' }} / {{ formatTime(detail.createdAt) }}</dd>
          </div>
          <div v-if="detail.reason" class="border-b border-line pb-2">
            <dt class="mb-1 text-ink-faint">原因 / 备注</dt>
            <dd class="whitespace-pre-wrap">{{ detail.reason }}</dd>
          </div>
          <div v-if="detail.userAgent" class="border-b border-line pb-2">
            <dt class="mb-1 text-ink-faint">User-Agent</dt>
            <dd class="break-all text-xs">{{ detail.userAgent }}</dd>
          </div>
        </dl>

        <h4 class="mt-6 font-serif text-base">变更前</h4>
        <pre
          class="mt-2 max-h-64 overflow-auto rounded-lg border border-line bg-warm-ivory/30 p-3 text-xs"
          >{{ json(detail.beforeData) }}</pre>
        <h4 class="mt-4 font-serif text-base">变更后</h4>
        <pre
          class="mt-2 max-h-64 overflow-auto rounded-lg border border-line bg-warm-ivory/30 p-3 text-xs"
          >{{ json(detail.afterData) }}</pre>
      </template>
    </el-drawer>
  </div>
</template>
