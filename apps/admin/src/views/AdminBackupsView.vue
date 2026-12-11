<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  ApiError,
  type AdminBackupDetail,
  type AdminBackupView,
  type PagedResult,
} from '@zqh/shared-types'
import { apiClient } from '@zqh/api-client'
import PageHeader from '../components/PageHeader.vue'
import PaginationBar from '../components/PaginationBar.vue'
import StatusTag from '../components/StatusTag.vue'
import { useAdminAuthStore } from '../stores/auth'

interface BackupQuery {
  page: number
  pageSize: number
  keyword?: string
  status?: string
}

const auth = useAdminAuthStore()
const query = reactive<BackupQuery>({ page: 1, pageSize: 20 })
const items = ref<AdminBackupView[]>([])
const total = ref(0)
const loading = ref(false)
const creating = ref(false)

const detailVisible = ref(false)
const detail = ref<AdminBackupDetail | null>(null)
const createVisible = ref(false)
const createNote = ref('')

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError || error instanceof Error ? error.message : fallback
}

function formatTime(value: string | null | undefined): string {
  return value ? value.slice(0, 19).replace('T', ' ') : '—'
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`
}

async function loadBackups(): Promise<void> {
  loading.value = true
  try {
    const params = new URLSearchParams({
      page: String(query.page),
      pageSize: String(query.pageSize),
    })
    if (query.keyword) params.set('keyword', query.keyword)
    if (query.status) params.set('status', query.status)
    const result = await apiClient.get<PagedResult<AdminBackupView>, PagedResult<AdminBackupView>>(
      `/admin/backups?${params.toString()}`,
    )
    items.value = result.items
    total.value = result.total
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载备份列表失败'))
  } finally {
    loading.value = false
  }
}

function applyFilters(): void {
  query.page = 1
  void loadBackups()
}

async function openDetail(row: AdminBackupView): Promise<void> {
  try {
    detail.value = await apiClient.get<AdminBackupDetail, AdminBackupDetail>(
      `/admin/backups/${row.id}`,
    )
    detailVisible.value = true
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载备份详情失败'))
  }
}

async function createBackup(): Promise<void> {
  creating.value = true
  try {
    await apiClient.post('/admin/backups', { note: createNote.value.trim() || undefined })
    ElMessage.success('备份已创建')
    createVisible.value = false
    createNote.value = ''
    await loadBackups()
  } catch (error) {
    ElMessage.error(errorMessage(error, '创建备份失败'))
  } finally {
    creating.value = false
  }
}

async function downloadBackup(row: AdminBackupView): Promise<void> {
  try {
    const response = await fetch(`/api/v1/admin/backups/${row.id}/download`, {
      headers: { Authorization: `Bearer ${auth.getAccessToken()}` },
    })
    if (!response.ok) throw new Error('下载失败')
    const blob = await response.blob()
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = row.fileName
    anchor.click()
    URL.revokeObjectURL(url)
  } catch (error) {
    ElMessage.error(errorMessage(error, '下载备份失败'))
  }
}

async function deleteBackup(row: AdminBackupView): Promise<void> {
  try {
    await ElMessageBox.confirm(
      `确认删除备份「${row.fileName}」？备份文件将一并删除，不可恢复。`,
      '删除确认',
      { confirmButtonText: '确认删除', cancelButtonText: '取消', type: 'warning' },
    )
  } catch {
    ElMessage.info('已取消删除')
    return
  }
  try {
    await apiClient.delete(`/admin/backups/${row.id}`)
    ElMessage.success('备份已删除')
    await loadBackups()
  } catch (error) {
    ElMessage.error(errorMessage(error, '删除备份失败'))
  }
}

watch(
  () => [query.page, query.pageSize],
  () => void loadBackups(),
)

onMounted(() => void loadBackups())
</script>

<template>
  <div>
    <PageHeader
      title="数据备份管理"
      description="通过 pg_dump 生成真实数据库备份，校验和落库；可下载与清理，操作全程审计"
    />

    <div class="admin-card">
      <div class="mb-4 flex flex-wrap items-end gap-3">
        <div class="w-full sm:w-56">
          <label class="mb-1 block text-xs text-ink-faint" for="backup-keyword">关键词</label>
          <el-input
            id="backup-keyword"
            v-model="query.keyword"
            placeholder="文件名 / 备注"
            clearable
            @keyup.enter="applyFilters"
          />
        </div>
        <div class="w-full sm:w-32">
          <label class="mb-1 block text-xs text-ink-faint" for="backup-status">状态</label>
          <el-select
            id="backup-status"
            v-model="query.status"
            placeholder="全部"
            clearable
            class="w-full"
            @change="applyFilters"
          >
            <el-option label="已完成" value="COMPLETED" />
            <el-option label="失败" value="FAILED" />
          </el-select>
        </div>
        <el-button type="primary" @click="applyFilters">查询</el-button>
        <el-button type="success" @click="createVisible = true">立即备份</el-button>
      </div>

      <div class="table-scroll">
        <el-table v-loading="loading" :data="items" row-key="id" stripe>
          <el-table-column prop="fileName" label="备份文件" min-width="240" />
          <el-table-column label="大小" width="100">
            <template #default="{ row }: { row: AdminBackupView }">
              {{ formatSize(row.sizeBytes) }}
            </template>
          </el-table-column>
          <el-table-column label="SHA-256" min-width="220">
            <template #default="{ row }: { row: AdminBackupView }">
              <span class="font-mono text-xs text-ink-faint">{{ row.checksum.slice(0, 20) }}…</span>
            </template>
          </el-table-column>
          <el-table-column label="状态" width="100">
            <template #default="{ row }: { row: AdminBackupView }">
              <StatusTag :status="row.status === 'COMPLETED' ? 'VERIFIED' : 'REJECTED'" />
            </template>
          </el-table-column>
          <el-table-column label="创建人 / 时间" min-width="190">
            <template #default="{ row }: { row: AdminBackupView }">
              {{ row.createdByName ?? '系统' }} / {{ formatTime(row.createdAt) }}
            </template>
          </el-table-column>
          <el-table-column label="操作" width="230" fixed="right">
            <template #default="{ row }: { row: AdminBackupView }">
              <el-button link type="primary" @click="openDetail(row)">详情</el-button>
              <el-button link type="primary" @click="downloadBackup(row)">下载</el-button>
              <el-button link type="danger" @click="deleteBackup(row)">删除</el-button>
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

    <el-drawer v-model="detailVisible" title="备份详情" size="min(560px, 94vw)">
      <template v-if="detail">
        <dl class="space-y-3 text-sm">
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">文件名 / 状态</dt>
            <dd>
              {{ detail.fileName }}
              <StatusTag :status="detail.status === 'COMPLETED' ? 'VERIFIED' : 'REJECTED'" />
            </dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">大小</dt>
            <dd>{{ formatSize(detail.sizeBytes) }}</dd>
          </div>
          <div class="border-b border-line pb-2">
            <dt class="mb-1 text-ink-faint">SHA-256 校验和</dt>
            <dd class="break-all font-mono text-xs">{{ detail.checksum }}</dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">创建人 / 完成时间</dt>
            <dd>{{ detail.createdByName ?? '系统' }} / {{ formatTime(detail.completedAt) }}</dd>
          </div>
          <div v-if="detail.note" class="border-b border-line pb-2">
            <dt class="mb-1 text-ink-faint">备注</dt>
            <dd class="whitespace-pre-wrap">{{ detail.note }}</dd>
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
          </li>
          <li v-if="!detail.auditLogs.length" class="text-ink-faint">暂无审计日志</li>
        </ul>
      </template>
    </el-drawer>

    <el-dialog v-model="createVisible" title="立即备份" width="min(480px, 92vw)">
      <p class="mb-3 text-sm text-ink-soft">
        将调用容器内 pg_dump 导出完整数据库 SQL 文件，并计算 SHA-256 写入数据库。
      </p>
      <label class="mb-1 block text-xs text-ink-faint" for="backup-note">备注（可选）</label>
      <el-input
        id="backup-note"
        v-model="createNote"
        type="textarea"
        :rows="3"
        maxlength="1000"
        placeholder="如：发布前备份"
      />
      <template #footer>
        <el-button @click="createVisible = false">取消</el-button>
        <el-button type="primary" :loading="creating" @click="createBackup">开始备份</el-button>
      </template>
    </el-dialog>
  </div>
</template>
