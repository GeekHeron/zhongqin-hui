<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import {
  ApiError,
  type AdminSystemSettingDetail,
  type AdminSystemSettingView,
  type PagedResult,
} from '@zqh/shared-types'
import { apiClient } from '@zqh/api-client'
import PageHeader from '../components/PageHeader.vue'
import PaginationBar from '../components/PaginationBar.vue'
import StatusTag from '../components/StatusTag.vue'

interface SettingQuery {
  page: number
  pageSize: number
  keyword?: string
  category?: string
}

interface SettingForm {
  key: string
  valueText: string
  category: string
  description: string
}

const query = reactive<SettingQuery>({ page: 1, pageSize: 20 })
const items = ref<AdminSystemSettingView[]>([])
const total = ref(0)
const loading = ref(false)

const detailVisible = ref(false)
const detail = ref<AdminSystemSettingDetail | null>(null)

const formVisible = ref(false)
const editingId = ref<string | null>(null)
const saving = ref(false)
const form = reactive<SettingForm>({
  key: '',
  valueText: '{}',
  category: '',
  description: '',
})

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError || error instanceof Error ? error.message : fallback
}

function formatTime(value: string | null | undefined): string {
  return value ? value.slice(0, 16).replace('T', ' ') : '—'
}

function displayValue(value: unknown): string {
  return typeof value === 'string' ? value : JSON.stringify(value)
}

async function loadSettings(): Promise<void> {
  loading.value = true
  try {
    const params = new URLSearchParams({
      page: String(query.page),
      pageSize: String(query.pageSize),
    })
    if (query.keyword) params.set('keyword', query.keyword)
    if (query.category) params.set('category', query.category)
    const result = await apiClient.get<
      PagedResult<AdminSystemSettingView>,
      PagedResult<AdminSystemSettingView>
    >(`/admin/settings?${params.toString()}`)
    items.value = result.items
    total.value = result.total
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载系统配置失败'))
  } finally {
    loading.value = false
  }
}

function applyFilters(): void {
  query.page = 1
  void loadSettings()
}

async function openDetail(row: AdminSystemSettingView): Promise<void> {
  try {
    detail.value = await apiClient.get<AdminSystemSettingDetail, AdminSystemSettingDetail>(
      `/admin/settings/${row.id}`,
    )
    detailVisible.value = true
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载配置详情失败'))
  }
}

function resetForm(): void {
  editingId.value = null
  form.key = ''
  form.valueText = '{}'
  form.category = ''
  form.description = ''
}

function openCreate(): void {
  resetForm()
  formVisible.value = true
}

async function openEdit(row: AdminSystemSettingView): Promise<void> {
  try {
    const data = await apiClient.get<AdminSystemSettingDetail, AdminSystemSettingDetail>(
      `/admin/settings/${row.id}`,
    )
    editingId.value = data.id
    form.key = data.key
    form.valueText = data.sensitive ? '' : JSON.stringify(data.value, null, 2)
    form.category = data.category
    form.description = data.description ?? ''
    formVisible.value = true
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载配置数据失败'))
  }
}

async function submitForm(): Promise<void> {
  if (!form.key.trim() || !form.category.trim()) {
    ElMessage.warning('请填写配置键与分类')
    return
  }
  if (editingId.value && !form.valueText.trim()) {
    // 敏感配置不回显明文，留空表示保持原值
  } else {
    try {
      JSON.parse(form.valueText)
    } catch {
      ElMessage.error('配置值必须是合法 JSON')
      return
    }
  }
  saving.value = true
  try {
    const value = JSON.parse(form.valueText || 'null')
    if (editingId.value) {
      await apiClient.put(`/admin/settings/${editingId.value}`, {
        ...(form.valueText.trim() ? { value } : {}),
        category: form.category.trim(),
        description: form.description.trim() || undefined,
      })
      ElMessage.success('配置已更新')
    } else {
      await apiClient.post('/admin/settings', {
        key: form.key.trim(),
        value,
        category: form.category.trim(),
        description: form.description.trim() || undefined,
      })
      ElMessage.success('配置已创建')
    }
    formVisible.value = false
    await loadSettings()
  } catch (error) {
    ElMessage.error(errorMessage(error, '保存配置失败'))
  } finally {
    saving.value = false
  }
}

watch(
  () => [query.page, query.pageSize],
  () => void loadSettings(),
)

onMounted(() => void loadSettings())
</script>

<template>
  <div>
    <PageHeader
      title="系统配置"
      description="站点与业务运行时配置；敏感键值以掩码展示，新增与变更写入审计日志"
    />

    <div class="admin-card">
      <div class="mb-4 flex flex-wrap items-end gap-3">
        <div class="w-full sm:w-48">
          <label class="mb-1 block text-xs text-ink-faint" for="setting-keyword">关键词</label>
          <el-input
            id="setting-keyword"
            v-model="query.keyword"
            placeholder="配置键 / 说明"
            clearable
            @keyup.enter="applyFilters"
          />
        </div>
        <div class="w-full sm:w-36">
          <label class="mb-1 block text-xs text-ink-faint" for="setting-category">分类</label>
          <el-input
            id="setting-category"
            v-model="query.category"
            placeholder="如：site"
            clearable
            @keyup.enter="applyFilters"
          />
        </div>
        <el-button type="primary" @click="applyFilters">查询</el-button>
        <el-button type="success" @click="openCreate">新建配置</el-button>
      </div>

      <div class="table-scroll">
        <el-table v-loading="loading" :data="items" row-key="id" stripe>
          <el-table-column prop="key" label="配置键" min-width="200" />
          <el-table-column label="当前值" min-width="240">
            <template #default="{ row }: { row: AdminSystemSettingView }">
              <span :class="row.sensitive ? 'text-warning' : ''">{{
                displayValue(row.value)
              }}</span>
              <StatusTag v-if="row.sensitive" status="HIDDEN" />
            </template>
          </el-table-column>
          <el-table-column prop="category" label="分类" min-width="110" />
          <el-table-column label="说明" min-width="180">
            <template #default="{ row }: { row: AdminSystemSettingView }">
              {{ row.description ?? '—' }}
            </template>
          </el-table-column>
          <el-table-column label="更新人 / 时间" min-width="180">
            <template #default="{ row }: { row: AdminSystemSettingView }">
              {{ row.updatedByName ?? '—' }} / {{ formatTime(row.updatedAt) }}
            </template>
          </el-table-column>
          <el-table-column label="操作" width="150" fixed="right">
            <template #default="{ row }: { row: AdminSystemSettingView }">
              <el-button link type="primary" @click="openDetail(row)">详情</el-button>
              <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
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

    <el-drawer v-model="detailVisible" title="配置详情" size="min(560px, 94vw)">
      <template v-if="detail">
        <dl class="space-y-3 text-sm">
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">配置键 / 分类</dt>
            <dd>{{ detail.key }} / {{ detail.category }}</dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">更新人</dt>
            <dd>{{ detail.updatedByName ?? '—' }}</dd>
          </div>
          <div v-if="detail.description" class="border-b border-line pb-2">
            <dt class="mb-1 text-ink-faint">说明</dt>
            <dd class="whitespace-pre-wrap">{{ detail.description }}</dd>
          </div>
          <div class="border-b border-line pb-2">
            <dt class="mb-1 text-ink-faint">配置值</dt>
            <dd class="whitespace-pre-wrap break-all">{{ displayValue(detail.value) }}</dd>
          </div>
        </dl>

        <h4 class="mt-6 font-serif text-base">变更审计</h4>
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
          <li v-if="!detail.auditLogs.length" class="text-ink-faint">暂无变更审计</li>
        </ul>
      </template>
    </el-drawer>

    <el-dialog
      v-model="formVisible"
      :title="`${editingId ? '编辑' : '新建'}系统配置`"
      width="min(600px, 94vw)"
    >
      <el-form label-position="top">
        <el-form-item label="配置键" required>
          <el-input
            v-model="form.key"
            maxlength="128"
            :disabled="!!editingId"
            placeholder="如：site.name"
          />
        </el-form-item>
        <el-form-item label="分类" required>
          <el-input v-model="form.category" maxlength="64" placeholder="如：site / compliance" />
        </el-form-item>
        <el-form-item label="配置值（JSON）" required>
          <el-input
            v-model="form.valueText"
            type="textarea"
            :rows="6"
            placeholder="如：JSON 对象，如站点名称配置"
          />
        </el-form-item>
        <el-form-item label="说明">
          <el-input v-model="form.description" type="textarea" :rows="2" maxlength="2000" />
        </el-form-item>
      </el-form>
      <p class="text-xs text-ink-faint">
        敏感键（含 secret/token/key）会以掩码展示；编辑时留空表示保持原值不变。
      </p>
      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submitForm">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>
