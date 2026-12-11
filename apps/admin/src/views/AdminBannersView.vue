<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue'
import axios from 'axios'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  ApiError,
  type AdminBannerDetail,
  type AdminBannerView,
  type PagedResult,
  type UploadResult,
} from '@zqh/shared-types'
import { apiClient } from '@zqh/api-client'
import PageHeader from '../components/PageHeader.vue'
import PaginationBar from '../components/PaginationBar.vue'
import StatusTag from '../components/StatusTag.vue'
import { useAdminAuthStore } from '../stores/auth'

interface BannerQuery {
  page: number
  pageSize: number
  keyword?: string
  position?: string
  status?: string
}

interface BannerForm {
  title: string
  imageFileId: string
  linkUrl: string
  position: string
  sortOrder: number
  startAt: string
  endAt: string
  status: string
}

const auth = useAdminAuthStore()
const query = reactive<BannerQuery>({ page: 1, pageSize: 20 })
const items = ref<AdminBannerView[]>([])
const total = ref(0)
const loading = ref(false)
const fileInput = ref<HTMLInputElement | null>(null)
const uploading = ref(false)
const previewUrl = ref('')

const detailVisible = ref(false)
const detail = ref<AdminBannerDetail | null>(null)

const formVisible = ref(false)
const editingId = ref<string | null>(null)
const saving = ref(false)
const form = reactive<BannerForm>({
  title: '',
  imageFileId: '',
  linkUrl: '',
  position: 'HOME_HERO',
  sortOrder: 0,
  startAt: '',
  endAt: '',
  status: 'INACTIVE',
})

const POSITION_LABELS: Record<string, string> = {
  HOME_HERO: '首页焦点',
  HOME_SIDE: '首页侧栏',
  OTHER: '其他位置',
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError || error instanceof Error ? error.message : fallback
}

function formatTime(value: string | null | undefined): string {
  return value ? value.slice(0, 16).replace('T', ' ') : '—'
}

async function loadBanners(): Promise<void> {
  loading.value = true
  try {
    const params = new URLSearchParams({
      page: String(query.page),
      pageSize: String(query.pageSize),
    })
    if (query.keyword) params.set('keyword', query.keyword)
    if (query.position) params.set('position', query.position)
    if (query.status) params.set('status', query.status)
    const result = await apiClient.get<PagedResult<AdminBannerView>, PagedResult<AdminBannerView>>(
      `/admin/banners?${params.toString()}`,
    )
    items.value = result.items
    total.value = result.total
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载 Banner 列表失败'))
  } finally {
    loading.value = false
  }
}

function applyFilters(): void {
  query.page = 1
  void loadBanners()
}

async function openDetail(row: AdminBannerView): Promise<void> {
  try {
    detail.value = await apiClient.get<AdminBannerDetail, AdminBannerDetail>(
      `/admin/banners/${row.id}`,
    )
    detailVisible.value = true
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载 Banner 详情失败'))
  }
}

function resetForm(): void {
  editingId.value = null
  form.title = ''
  form.imageFileId = ''
  form.linkUrl = ''
  form.position = 'HOME_HERO'
  form.sortOrder = 0
  form.startAt = ''
  form.endAt = ''
  form.status = 'INACTIVE'
  previewUrl.value = ''
}

function openCreate(): void {
  resetForm()
  formVisible.value = true
}

async function openEdit(row: AdminBannerView): Promise<void> {
  try {
    const data = await apiClient.get<AdminBannerDetail, AdminBannerDetail>(
      `/admin/banners/${row.id}`,
    )
    editingId.value = data.id
    form.title = data.title
    form.imageFileId = data.imageFileId
    form.linkUrl = data.linkUrl ?? ''
    form.position = data.position
    form.sortOrder = data.sortOrder
    form.startAt = data.startAt ?? ''
    form.endAt = data.endAt ?? ''
    form.status = data.status
    previewUrl.value = data.imageUrl ?? ''
    formVisible.value = true
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载 Banner 数据失败'))
  }
}

async function onFileChange(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) {
    ElMessage.error('仅支持 JPG/PNG/WebP/GIF 图片')
    return
  }
  if (file.size > 5 * 1024 * 1024) {
    ElMessage.error('图片不能超过 5MB')
    return
  }
  const payload = new FormData()
  payload.append('file', file)
  uploading.value = true
  try {
    const response = await axios.post<{ code: number; data: UploadResult }>(
      '/api/v1/files/upload',
      payload,
      {
        headers: {
          Authorization: `Bearer ${auth.getAccessToken()}`,
          'Content-Type': 'multipart/form-data',
        },
      },
    )
    form.imageFileId = response.data.data.id
    previewUrl.value = response.data.data.url
    ElMessage.success('图片上传成功')
  } catch (error) {
    ElMessage.error(errorMessage(error, '图片上传失败'))
  } finally {
    uploading.value = false
    input.value = ''
  }
}

async function submitForm(): Promise<void> {
  if (!form.title.trim()) {
    ElMessage.warning('请填写标题')
    return
  }
  if (!form.imageFileId) {
    ElMessage.warning('请上传图片')
    return
  }
  if (form.startAt && form.endAt && new Date(form.endAt) <= new Date(form.startAt)) {
    ElMessage.warning('结束时间必须晚于开始时间')
    return
  }
  saving.value = true
  try {
    const payload = {
      title: form.title.trim(),
      imageFileId: form.imageFileId,
      linkUrl: form.linkUrl.trim() || undefined,
      position: form.position,
      sortOrder: form.sortOrder,
      startAt: form.startAt || undefined,
      endAt: form.endAt || undefined,
      status: form.status,
    }
    if (editingId.value) {
      await apiClient.put(`/admin/banners/${editingId.value}`, payload)
      ElMessage.success('Banner 已更新')
    } else {
      await apiClient.post('/admin/banners', payload)
      ElMessage.success('Banner 已创建')
    }
    formVisible.value = false
    await loadBanners()
  } catch (error) {
    ElMessage.error(errorMessage(error, '保存 Banner 失败'))
  } finally {
    saving.value = false
  }
}

async function setStatus(row: AdminBannerView, activate: boolean): Promise<void> {
  const label = activate ? '启用' : '停用'
  try {
    await ElMessageBox.confirm(`确认${label}「${row.title}」？`, '操作确认', {
      confirmButtonText: `确认${label}`,
      cancelButtonText: '取消',
      type: activate ? 'success' : 'warning',
    })
  } catch {
    ElMessage.info('已取消操作')
    return
  }
  try {
    await apiClient.post(`/admin/banners/${row.id}/${activate ? 'activate' : 'deactivate'}`, {})
    ElMessage.success(`${label}成功`)
    await loadBanners()
  } catch (error) {
    ElMessage.error(errorMessage(error, `${label}失败`))
  }
}

async function deleteBanner(row: AdminBannerView): Promise<void> {
  try {
    await ElMessageBox.confirm(`确认删除「${row.title}」？此操作不可恢复。`, '删除确认', {
      confirmButtonText: '确认删除',
      cancelButtonText: '取消',
      type: 'warning',
    })
  } catch {
    ElMessage.info('已取消删除')
    return
  }
  try {
    await apiClient.delete(`/admin/banners/${row.id}`)
    ElMessage.success('Banner 已删除')
    await loadBanners()
  } catch (error) {
    ElMessage.error(errorMessage(error, '删除 Banner 失败'))
  }
}

watch(
  () => [query.page, query.pageSize],
  () => void loadBanners(),
)

onMounted(() => void loadBanners())
</script>

<template>
  <div>
    <PageHeader
      title="Banner 管理"
      description="首页与栏目 Banner 的排期、排序与启停；图片文件与展示时间由服务端校验，操作写入审计日志"
    />

    <div class="admin-card">
      <div class="mb-4 flex flex-wrap items-end gap-3">
        <div class="w-full sm:w-48">
          <label class="mb-1 block text-xs text-ink-faint" for="banner-keyword">关键词</label>
          <el-input
            id="banner-keyword"
            v-model="query.keyword"
            placeholder="标题 / 链接"
            clearable
            @keyup.enter="applyFilters"
          />
        </div>
        <div class="w-full sm:w-32">
          <label class="mb-1 block text-xs text-ink-faint" for="banner-position">位置</label>
          <el-select
            id="banner-position"
            v-model="query.position"
            placeholder="全部"
            clearable
            class="w-full"
            @change="applyFilters"
          >
            <el-option
              v-for="(label, value) in POSITION_LABELS"
              :key="value"
              :label="label"
              :value="value"
            />
          </el-select>
        </div>
        <div class="w-full sm:w-32">
          <label class="mb-1 block text-xs text-ink-faint" for="banner-status">状态</label>
          <el-select
            id="banner-status"
            v-model="query.status"
            placeholder="全部"
            clearable
            class="w-full"
            @change="applyFilters"
          >
            <el-option label="启用" value="ACTIVE" />
            <el-option label="停用" value="INACTIVE" />
          </el-select>
        </div>
        <el-button type="primary" @click="applyFilters">查询</el-button>
        <el-button type="success" @click="openCreate">新建 Banner</el-button>
      </div>

      <div class="table-scroll">
        <el-table v-loading="loading" :data="items" row-key="id" stripe>
          <el-table-column label="图片 / 标题" min-width="240">
            <template #default="{ row }: { row: AdminBannerView }">
              <div class="flex items-center gap-3">
                <img
                  v-if="row.imageUrl"
                  :src="row.imageUrl"
                  alt="Banner 图片"
                  class="h-12 w-20 rounded border border-line object-cover"
                />
                <div>
                  <p class="font-medium">{{ row.title }}</p>
                  <p class="text-xs text-ink-faint">{{ row.linkUrl ?? '无跳转链接' }}</p>
                </div>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="位置 / 排序" min-width="130">
            <template #default="{ row }: { row: AdminBannerView }">
              {{ POSITION_LABELS[row.position] ?? row.position }} / {{ row.sortOrder }}
            </template>
          </el-table-column>
          <el-table-column label="展示时间" min-width="200">
            <template #default="{ row }: { row: AdminBannerView }">
              {{ formatTime(row.startAt) }} ~ {{ formatTime(row.endAt) }}
            </template>
          </el-table-column>
          <el-table-column label="状态" width="100">
            <template #default="{ row }: { row: AdminBannerView }">
              <StatusTag :status="row.status" />
            </template>
          </el-table-column>
          <el-table-column label="操作" width="230" fixed="right">
            <template #default="{ row }: { row: AdminBannerView }">
              <el-button link type="primary" @click="openDetail(row)">详情</el-button>
              <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
              <el-button
                v-if="row.status === 'INACTIVE'"
                link
                type="primary"
                @click="setStatus(row, true)"
              >
                启用
              </el-button>
              <el-button v-else link type="warning" @click="setStatus(row, false)">停用</el-button>
              <el-button link type="danger" @click="deleteBanner(row)">删除</el-button>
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

    <el-drawer v-model="detailVisible" title="Banner 详情" size="min(520px, 94vw)">
      <template v-if="detail">
        <img
          v-if="detail.imageUrl"
          :src="detail.imageUrl"
          alt="Banner 预览"
          class="mb-4 w-full rounded border border-line object-cover"
        />
        <dl class="space-y-3 text-sm">
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">标题 / 状态</dt>
            <dd>{{ detail.title }} <StatusTag :status="detail.status" /></dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">位置 / 排序</dt>
            <dd>
              {{ POSITION_LABELS[detail.position] ?? detail.position }} / {{ detail.sortOrder }}
            </dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">跳转链接</dt>
            <dd>{{ detail.linkUrl ?? '—' }}</dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">展示时间</dt>
            <dd>{{ formatTime(detail.startAt) }} ~ {{ formatTime(detail.endAt) }}</dd>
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

    <el-dialog
      v-model="formVisible"
      :title="`${editingId ? '编辑' : '新建'} Banner`"
      width="min(620px, 94vw)"
    >
      <el-form label-position="top">
        <el-form-item label="标题" required>
          <el-input v-model="form.title" maxlength="128" />
        </el-form-item>
        <el-form-item label="图片" required>
          <div class="flex items-center gap-3">
            <img
              v-if="previewUrl"
              :src="previewUrl"
              alt="图片预览"
              class="h-16 w-28 rounded border border-line object-cover"
            />
            <div>
              <input
                ref="fileInput"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                class="hidden"
                @change="onFileChange"
              />
              <el-button :loading="uploading" @click="fileInput?.click()">选择图片</el-button>
              <p class="mt-1 text-xs text-ink-faint">JPG/PNG/WebP/GIF，不超过 5MB</p>
            </div>
          </div>
        </el-form-item>
        <el-form-item label="跳转链接">
          <el-input
            v-model="form.linkUrl"
            maxlength="512"
            placeholder="如：/surnames 或 https://..."
          />
        </el-form-item>
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <el-form-item label="展示位置">
            <el-select v-model="form.position" class="w-full">
              <el-option
                v-for="(label, value) in POSITION_LABELS"
                :key="value"
                :label="label"
                :value="value"
              />
            </el-select>
          </el-form-item>
          <el-form-item label="排序（越小越靠前）">
            <el-input-number v-model="form.sortOrder" :min="0" :max="9999" />
          </el-form-item>
        </div>
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <el-form-item label="开始时间（ISO 8601）">
            <el-input v-model="form.startAt" placeholder="2026-12-10T00:00:00+08:00" />
          </el-form-item>
          <el-form-item label="结束时间（ISO 8601）">
            <el-input v-model="form.endAt" placeholder="2026-12-20T00:00:00+08:00" />
          </el-form-item>
        </div>
        <el-form-item label="状态">
          <el-select v-model="form.status" class="w-full">
            <el-option label="停用" value="INACTIVE" />
            <el-option label="启用" value="ACTIVE" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submitForm">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>
