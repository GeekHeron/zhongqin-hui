<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  ApiError,
  type AdminPostDetail,
  type AdminPostView,
  type PagedResult,
} from '@zqh/shared-types'
import { apiClient } from '@zqh/api-client'
import PageHeader from '../components/PageHeader.vue'
import PaginationBar from '../components/PaginationBar.vue'
import StatusTag from '../components/StatusTag.vue'

interface PostQuery {
  page: number
  pageSize: number
  keyword?: string
  status?: string
  visibility?: string
  province?: string
}

interface PostForm {
  title: string
  content: string
  visibility: string
  regionProvince: string
  regionCity: string
}

const query = reactive<PostQuery>({ page: 1, pageSize: 20 })
const items = ref<AdminPostView[]>([])
const total = ref(0)
const loading = ref(false)

const detailVisible = ref(false)
const detail = ref<AdminPostDetail | null>(null)

const editVisible = ref(false)
const editingId = ref<string | null>(null)
const saving = ref(false)
const form = reactive<PostForm>({
  title: '',
  content: '',
  visibility: 'PUBLIC',
  regionProvince: '',
  regionCity: '',
})

const rejectVisible = ref(false)
const rejectTarget = ref<AdminPostView | null>(null)
const rejectNote = ref('')
const rejectSaving = ref(false)

const STATUS_OPTIONS = [
  { value: 'PENDING', label: '待审核' },
  { value: 'PUBLISHED', label: '已发布' },
  { value: 'REJECTED', label: '已驳回' },
  { value: 'HIDDEN', label: '已隐藏' },
  { value: 'DRAFT', label: '草稿' },
] as const

const VISIBILITY_LABELS: Record<string, string> = {
  PUBLIC: '公开',
  MEMBERS: '仅成员',
  PRIVATE: '私密',
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError || error instanceof Error ? error.message : fallback
}

function formatTime(value: string | null | undefined): string {
  return value ? value.slice(0, 16).replace('T', ' ') : '—'
}

function snippet(value: string | null | undefined): string {
  const text = value ?? ''
  return text.length > 80 ? `${text.slice(0, 80)}…` : text
}

async function loadPosts(): Promise<void> {
  loading.value = true
  try {
    const params = new URLSearchParams({
      page: String(query.page),
      pageSize: String(query.pageSize),
    })
    if (query.keyword) params.set('keyword', query.keyword)
    if (query.status) params.set('status', query.status)
    if (query.visibility) params.set('visibility', query.visibility)
    if (query.province) params.set('province', query.province)
    const result = await apiClient.get<PagedResult<AdminPostView>, PagedResult<AdminPostView>>(
      `/admin/posts?${params.toString()}`,
    )
    items.value = result.items
    total.value = result.total
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载动态列表失败'))
  } finally {
    loading.value = false
  }
}

function applyFilters(): void {
  query.page = 1
  void loadPosts()
}

async function openDetail(row: AdminPostView): Promise<void> {
  try {
    detail.value = await apiClient.get<AdminPostDetail, AdminPostDetail>(`/admin/posts/${row.id}`)
    detailVisible.value = true
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载动态详情失败'))
  }
}

function openEdit(row: AdminPostView): void {
  editingId.value = row.id
  form.title = row.title ?? ''
  form.content = row.content
  form.visibility = row.visibility
  form.regionProvince = row.regionProvince ?? ''
  form.regionCity = row.regionCity ?? ''
  editVisible.value = true
}

async function submitEdit(): Promise<void> {
  if (!form.content.trim()) {
    ElMessage.warning('动态内容不能为空')
    return
  }
  if (!editingId.value) return
  saving.value = true
  try {
    await apiClient.put(`/admin/posts/${editingId.value}`, {
      title: form.title.trim() || undefined,
      content: form.content.trim(),
      visibility: form.visibility,
      regionProvince: form.regionProvince.trim() || undefined,
      regionCity: form.regionCity.trim() || undefined,
    })
    ElMessage.success('动态已更新')
    editVisible.value = false
    await loadPosts()
  } catch (error) {
    ElMessage.error(errorMessage(error, '更新动态失败'))
  } finally {
    saving.value = false
  }
}

async function simpleAction(
  row: AdminPostView,
  action: 'approve' | 'hide' | 'restore',
  label: string,
): Promise<void> {
  try {
    await ElMessageBox.confirm(`确认${label}该动态？`, '操作确认', {
      confirmButtonText: `确认${label}`,
      cancelButtonText: '取消',
      type: action === 'hide' ? 'warning' : 'success',
    })
  } catch {
    ElMessage.info('已取消操作')
    return
  }
  try {
    await apiClient.post(`/admin/posts/${row.id}/${action}`, {})
    ElMessage.success(`${label}成功`)
    await loadPosts()
  } catch (error) {
    ElMessage.error(errorMessage(error, `${label}失败`))
  }
}

function openReject(row: AdminPostView): void {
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
    await apiClient.post(`/admin/posts/${rejectTarget.value.id}/reject`, {
      note: rejectNote.value.trim(),
    })
    ElMessage.success('动态已驳回')
    rejectVisible.value = false
    await loadPosts()
  } catch (error) {
    ElMessage.error(errorMessage(error, '驳回失败'))
  } finally {
    rejectSaving.value = false
  }
}

async function deletePost(row: AdminPostView): Promise<void> {
  try {
    await ElMessageBox.confirm('确认删除该动态？删除后前台不再展示。', '删除确认', {
      confirmButtonText: '确认删除',
      cancelButtonText: '取消',
      type: 'warning',
    })
  } catch {
    ElMessage.info('已取消删除')
    return
  }
  try {
    await apiClient.delete(`/admin/posts/${row.id}`)
    ElMessage.success('动态已删除')
    await loadPosts()
  } catch (error) {
    ElMessage.error(errorMessage(error, '删除动态失败'))
  }
}

watch(
  () => [query.page, query.pageSize],
  () => void loadPosts(),
)

onMounted(() => void loadPosts())
</script>

<template>
  <div>
    <PageHeader
      title="社区动态管理"
      description="动态审核、编辑、隐藏与删除；按地区/组织/家族/作者数据范围过滤，操作写入审计日志"
    />

    <div class="admin-card">
      <div class="mb-4 flex flex-wrap items-end gap-3">
        <div class="w-full sm:w-48">
          <label class="mb-1 block text-xs text-ink-faint" for="post-keyword">关键词</label>
          <el-input
            id="post-keyword"
            v-model="query.keyword"
            placeholder="标题 / 正文"
            clearable
            @keyup.enter="applyFilters"
          />
        </div>
        <div class="w-full sm:w-32">
          <label class="mb-1 block text-xs text-ink-faint" for="post-status">状态</label>
          <el-select
            id="post-status"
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
          <label class="mb-1 block text-xs text-ink-faint" for="post-visibility">可见性</label>
          <el-select
            id="post-visibility"
            v-model="query.visibility"
            placeholder="全部"
            clearable
            class="w-full"
            @change="applyFilters"
          >
            <el-option
              v-for="(label, value) in VISIBILITY_LABELS"
              :key="value"
              :label="label"
              :value="value"
            />
          </el-select>
        </div>
        <div class="w-full sm:w-36">
          <label class="mb-1 block text-xs text-ink-faint" for="post-province">省份</label>
          <el-input
            id="post-province"
            v-model="query.province"
            placeholder="如：广东省"
            clearable
            @keyup.enter="applyFilters"
          />
        </div>
        <el-button type="primary" @click="applyFilters">查询</el-button>
      </div>

      <div class="table-scroll">
        <el-table v-loading="loading" :data="items" row-key="id" stripe>
          <el-table-column label="动态" min-width="220">
            <template #default="{ row }: { row: AdminPostView }">
              <p class="font-medium">{{ row.title ?? snippet(row.content) }}</p>
              <p v-if="row.title" class="text-xs text-ink-faint">{{ snippet(row.content) }}</p>
            </template>
          </el-table-column>
          <el-table-column label="作者 / 话题" min-width="140">
            <template #default="{ row }: { row: AdminPostView }">
              {{ row.authorName }} / {{ row.topicName ?? '—' }}
            </template>
          </el-table-column>
          <el-table-column label="地区" min-width="130">
            <template #default="{ row }: { row: AdminPostView }">
              {{ [row.regionProvince, row.regionCity].filter(Boolean).join(' / ') || '—' }}
            </template>
          </el-table-column>
          <el-table-column label="互动" min-width="130">
            <template #default="{ row }: { row: AdminPostView }">
              赞 {{ row.likeCount }} · 评 {{ row.commentCount }} · 藏 {{ row.favoriteCount }}
            </template>
          </el-table-column>
          <el-table-column label="可见性" width="90">
            <template #default="{ row }: { row: AdminPostView }">
              {{ VISIBILITY_LABELS[row.visibility] ?? row.visibility }}
            </template>
          </el-table-column>
          <el-table-column label="状态" width="100">
            <template #default="{ row }: { row: AdminPostView }">
              <StatusTag :status="row.status" />
            </template>
          </el-table-column>
          <el-table-column label="操作" width="290" fixed="right">
            <template #default="{ row }: { row: AdminPostView }">
              <el-button link type="primary" @click="openDetail(row)">详情</el-button>
              <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
              <el-button
                v-if="row.status === 'PENDING'"
                link
                type="primary"
                @click="simpleAction(row, 'approve', '通过')"
              >
                通过
              </el-button>
              <el-button
                v-if="row.status === 'PENDING'"
                link
                type="danger"
                @click="openReject(row)"
              >
                驳回
              </el-button>
              <el-button
                v-if="row.status === 'PUBLISHED'"
                link
                type="warning"
                @click="simpleAction(row, 'hide', '隐藏')"
              >
                隐藏
              </el-button>
              <el-button
                v-if="row.status === 'HIDDEN' || row.status === 'REJECTED'"
                link
                type="primary"
                @click="simpleAction(row, 'restore', '恢复')"
              >
                恢复
              </el-button>
              <el-button link type="danger" @click="deletePost(row)">删除</el-button>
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

    <el-drawer v-model="detailVisible" title="动态详情" size="min(600px, 94vw)">
      <template v-if="detail">
        <dl class="space-y-3 text-sm">
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">标题</dt>
            <dd>{{ detail.title ?? '—' }}</dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">作者 / 状态</dt>
            <dd>{{ detail.authorName }} <StatusTag :status="detail.status" /></dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">可见性 / 地区</dt>
            <dd>
              {{ VISIBILITY_LABELS[detail.visibility] ?? detail.visibility }} /
              {{ [detail.regionProvince, detail.regionCity].filter(Boolean).join(' / ') || '—' }}
            </dd>
          </div>
          <div v-if="detail.reviewNote" class="border-b border-line pb-2">
            <dt class="mb-1 text-ink-faint">审核意见</dt>
            <dd class="whitespace-pre-wrap">{{ detail.reviewNote }}</dd>
          </div>
          <div class="border-b border-line pb-2">
            <dt class="mb-1 text-ink-faint">正文</dt>
            <dd class="whitespace-pre-wrap">{{ detail.content }}</dd>
          </div>
          <div v-if="detail.images.length" class="border-b border-line pb-2">
            <dt class="mb-1 text-ink-faint">图片</dt>
            <dd class="flex flex-wrap gap-2">
              <img
                v-for="(url, index) in detail.images"
                :key="index"
                :src="url"
                alt="动态图片"
                class="h-24 w-24 rounded border border-line object-cover"
              />
            </dd>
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
              {{ record.reviewerName ?? '系统' }} · {{ record.fromStatus ?? '—' }} →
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
          </li>
          <li v-if="!detail.auditLogs.length" class="text-ink-faint">暂无审计日志</li>
        </ul>
      </template>
    </el-drawer>

    <el-dialog v-model="editVisible" title="编辑动态" width="min(600px, 94vw)">
      <el-form label-position="top">
        <el-form-item label="标题">
          <el-input v-model="form.title" maxlength="256" />
        </el-form-item>
        <el-form-item label="正文" required>
          <el-input v-model="form.content" type="textarea" :rows="6" maxlength="20000" />
        </el-form-item>
        <el-form-item label="可见性">
          <el-select v-model="form.visibility" class="w-full">
            <el-option
              v-for="(label, value) in VISIBILITY_LABELS"
              :key="value"
              :label="label"
              :value="value"
            />
          </el-select>
        </el-form-item>
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <el-form-item label="省份">
            <el-input v-model="form.regionProvince" maxlength="64" />
          </el-form-item>
          <el-form-item label="城市">
            <el-input v-model="form.regionCity" maxlength="64" />
          </el-form-item>
        </div>
      </el-form>
      <template #footer>
        <el-button @click="editVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submitEdit">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="rejectVisible" title="驳回动态" width="min(480px, 92vw)">
      <label class="mb-1 block text-xs text-ink-faint" for="post-reject-note"
        >驳回原因（必填）</label
      >
      <el-input
        id="post-reject-note"
        v-model="rejectNote"
        type="textarea"
        :rows="4"
        placeholder="请说明动态内容存在的问题"
      />
      <template #footer>
        <el-button @click="rejectVisible = false">取消</el-button>
        <el-button type="danger" :loading="rejectSaving" @click="submitReject">确认驳回</el-button>
      </template>
    </el-dialog>
  </div>
</template>
