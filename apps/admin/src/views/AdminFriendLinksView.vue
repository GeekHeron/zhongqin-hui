<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue'
import axios from 'axios'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  ApiError,
  type AdminFriendLinkDetail,
  type AdminFriendLinkView,
  type PagedResult,
  type UploadResult,
} from '@zqh/shared-types'
import { apiClient } from '@zqh/api-client'
import PageHeader from '../components/PageHeader.vue'
import PaginationBar from '../components/PaginationBar.vue'
import StatusTag from '../components/StatusTag.vue'
import { useAdminAuthStore } from '../stores/auth'

interface LinkQuery {
  page: number
  pageSize: number
  keyword?: string
  status?: string
}

interface LinkForm {
  name: string
  url: string
  logoFileId: string
  sortOrder: number
  status: string
}

const auth = useAdminAuthStore()
const query = reactive<LinkQuery>({ page: 1, pageSize: 20 })
const items = ref<AdminFriendLinkView[]>([])
const total = ref(0)
const loading = ref(false)
const fileInput = ref<HTMLInputElement | null>(null)
const uploading = ref(false)
const previewUrl = ref('')

const detailVisible = ref(false)
const detail = ref<AdminFriendLinkDetail | null>(null)

const formVisible = ref(false)
const editingId = ref<string | null>(null)
const saving = ref(false)
const form = reactive<LinkForm>({
  name: '',
  url: '',
  logoFileId: '',
  sortOrder: 0,
  status: 'ACTIVE',
})

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError || error instanceof Error ? error.message : fallback
}

function formatTime(value: string | null | undefined): string {
  return value ? value.slice(0, 16).replace('T', ' ') : '—'
}

async function loadLinks(): Promise<void> {
  loading.value = true
  try {
    const params = new URLSearchParams({
      page: String(query.page),
      pageSize: String(query.pageSize),
    })
    if (query.keyword) params.set('keyword', query.keyword)
    if (query.status) params.set('status', query.status)
    const result = await apiClient.get<
      PagedResult<AdminFriendLinkView>,
      PagedResult<AdminFriendLinkView>
    >(`/admin/friend-links?${params.toString()}`)
    items.value = result.items
    total.value = result.total
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载友情链接列表失败'))
  } finally {
    loading.value = false
  }
}

function applyFilters(): void {
  query.page = 1
  void loadLinks()
}

async function openDetail(row: AdminFriendLinkView): Promise<void> {
  try {
    detail.value = await apiClient.get<AdminFriendLinkDetail, AdminFriendLinkDetail>(
      `/admin/friend-links/${row.id}`,
    )
    detailVisible.value = true
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载友情链接详情失败'))
  }
}

function resetForm(): void {
  editingId.value = null
  form.name = ''
  form.url = ''
  form.logoFileId = ''
  form.sortOrder = 0
  form.status = 'ACTIVE'
  previewUrl.value = ''
}

function openCreate(): void {
  resetForm()
  formVisible.value = true
}

async function openEdit(row: AdminFriendLinkView): Promise<void> {
  try {
    const data = await apiClient.get<AdminFriendLinkDetail, AdminFriendLinkDetail>(
      `/admin/friend-links/${row.id}`,
    )
    editingId.value = data.id
    form.name = data.name
    form.url = data.url
    form.logoFileId = data.logoFileId ?? ''
    form.sortOrder = data.sortOrder
    form.status = data.status
    previewUrl.value = data.logoUrl ?? ''
    formVisible.value = true
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载友情链接数据失败'))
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
    form.logoFileId = response.data.data.id
    previewUrl.value = response.data.data.url
    ElMessage.success('Logo 上传成功')
  } catch (error) {
    ElMessage.error(errorMessage(error, 'Logo 上传失败'))
  } finally {
    uploading.value = false
    input.value = ''
  }
}

async function submitForm(): Promise<void> {
  if (!form.name.trim() || !form.url.trim()) {
    ElMessage.warning('请填写名称与链接')
    return
  }
  if (!/^https?:\/\//i.test(form.url.trim())) {
    ElMessage.warning('友情链接必须以 http:// 或 https:// 开头')
    return
  }
  saving.value = true
  try {
    const payload = {
      name: form.name.trim(),
      url: form.url.trim(),
      logoFileId: form.logoFileId || null,
      sortOrder: form.sortOrder,
      status: form.status,
    }
    if (editingId.value) {
      await apiClient.put(`/admin/friend-links/${editingId.value}`, payload)
      ElMessage.success('友情链接已更新')
    } else {
      await apiClient.post('/admin/friend-links', payload)
      ElMessage.success('友情链接已创建')
    }
    formVisible.value = false
    await loadLinks()
  } catch (error) {
    ElMessage.error(errorMessage(error, '保存友情链接失败'))
  } finally {
    saving.value = false
  }
}

async function setStatus(row: AdminFriendLinkView, activate: boolean): Promise<void> {
  const label = activate ? '启用' : '停用'
  try {
    await ElMessageBox.confirm(`确认${label}「${row.name}」？`, '操作确认', {
      confirmButtonText: `确认${label}`,
      cancelButtonText: '取消',
      type: activate ? 'success' : 'warning',
    })
  } catch {
    ElMessage.info('已取消操作')
    return
  }
  try {
    await apiClient.post(
      `/admin/friend-links/${row.id}/${activate ? 'activate' : 'deactivate'}`,
      {},
    )
    ElMessage.success(`${label}成功`)
    await loadLinks()
  } catch (error) {
    ElMessage.error(errorMessage(error, `${label}失败`))
  }
}

async function deleteLink(row: AdminFriendLinkView): Promise<void> {
  try {
    await ElMessageBox.confirm(`确认删除「${row.name}」？此操作不可恢复。`, '删除确认', {
      confirmButtonText: '确认删除',
      cancelButtonText: '取消',
      type: 'warning',
    })
  } catch {
    ElMessage.info('已取消删除')
    return
  }
  try {
    await apiClient.delete(`/admin/friend-links/${row.id}`)
    ElMessage.success('友情链接已删除')
    await loadLinks()
  } catch (error) {
    ElMessage.error(errorMessage(error, '删除友情链接失败'))
  }
}

watch(
  () => [query.page, query.pageSize],
  () => void loadLinks(),
)

onMounted(() => void loadLinks())
</script>

<template>
  <div>
    <PageHeader
      title="友情链接管理"
      description="站外友情链接的 Logo、排序与启停；链接必须为 http(s) 站外地址，操作写入审计日志"
    />

    <div class="admin-card">
      <div class="mb-4 flex flex-wrap items-end gap-3">
        <div class="w-full sm:w-48">
          <label class="mb-1 block text-xs text-ink-faint" for="link-keyword">关键词</label>
          <el-input
            id="link-keyword"
            v-model="query.keyword"
            placeholder="名称 / 链接"
            clearable
            @keyup.enter="applyFilters"
          />
        </div>
        <div class="w-full sm:w-32">
          <label class="mb-1 block text-xs text-ink-faint" for="link-status">状态</label>
          <el-select
            id="link-status"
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
        <el-button type="success" @click="openCreate">新建友情链接</el-button>
      </div>

      <div class="table-scroll">
        <el-table v-loading="loading" :data="items" row-key="id" stripe>
          <el-table-column label="名称 / Logo" min-width="200">
            <template #default="{ row }: { row: AdminFriendLinkView }">
              <div class="flex items-center gap-3">
                <img
                  v-if="row.logoUrl"
                  :src="row.logoUrl"
                  alt="友链 Logo"
                  class="h-10 w-10 rounded border border-line object-contain"
                />
                <span class="font-medium">{{ row.name }}</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column prop="url" label="链接" min-width="240" />
          <el-table-column label="排序" width="90">
            <template #default="{ row }: { row: AdminFriendLinkView }">
              {{ row.sortOrder }}
            </template>
          </el-table-column>
          <el-table-column label="状态" width="100">
            <template #default="{ row }: { row: AdminFriendLinkView }">
              <StatusTag :status="row.status" />
            </template>
          </el-table-column>
          <el-table-column label="操作" width="230" fixed="right">
            <template #default="{ row }: { row: AdminFriendLinkView }">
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
              <el-button link type="danger" @click="deleteLink(row)">删除</el-button>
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

    <el-drawer v-model="detailVisible" title="友情链接详情" size="min(520px, 94vw)">
      <template v-if="detail">
        <img
          v-if="detail.logoUrl"
          :src="detail.logoUrl"
          alt="友链 Logo"
          class="mb-4 h-16 w-16 rounded border border-line object-contain"
        />
        <dl class="space-y-3 text-sm">
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">名称 / 状态</dt>
            <dd>{{ detail.name }} <StatusTag :status="detail.status" /></dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">链接</dt>
            <dd class="break-all">{{ detail.url }}</dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">排序</dt>
            <dd>{{ detail.sortOrder }}</dd>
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
      :title="`${editingId ? '编辑' : '新建'}友情链接`"
      width="min(560px, 94vw)"
    >
      <el-form label-position="top">
        <el-form-item label="名称" required>
          <el-input v-model="form.name" maxlength="128" />
        </el-form-item>
        <el-form-item label="链接" required>
          <el-input v-model="form.url" maxlength="256" placeholder="https://example.com" />
        </el-form-item>
        <el-form-item label="Logo（可选）">
          <div class="flex items-center gap-3">
            <img
              v-if="previewUrl"
              :src="previewUrl"
              alt="Logo 预览"
              class="h-12 w-12 rounded border border-line object-contain"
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
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <el-form-item label="排序（越小越靠前）">
            <el-input-number v-model="form.sortOrder" :min="0" :max="9999" />
          </el-form-item>
          <el-form-item label="状态">
            <el-select v-model="form.status" class="w-full">
              <el-option label="启用" value="ACTIVE" />
              <el-option label="停用" value="INACTIVE" />
            </el-select>
          </el-form-item>
        </div>
      </el-form>
      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submitForm">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>
