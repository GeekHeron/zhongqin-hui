<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  ApiError,
  type AdminArticleDetail,
  type AdminArticleView,
  type ArticleCategoryView,
  type PagedResult,
} from '@zqh/shared-types'
import { apiClient } from '@zqh/api-client'
import PageHeader from './PageHeader.vue'
import PaginationBar from './PaginationBar.vue'
import StatusTag from './StatusTag.vue'

const props = defineProps<{ news?: boolean }>()

const basePath = props.news ? '/admin/news' : '/admin/articles'
const pageTitle = props.news ? '新闻管理' : '文章管理'
const pageDescription = props.news
  ? '新闻为文章的新闻分类子集，强制归类 news；来源标注与核实状态受服务端纪律校验'
  : '文化文章审核与来源标注；标记已核实必须填写资料来源，操作写入审计日志'

interface ArticleQuery {
  page: number
  pageSize: number
  keyword?: string
  status?: string
  categorySlug?: string
  verificationStatus?: string
}

interface ArticleForm {
  title: string
  summary: string
  content: string
  categoryId: string
  source: string
  verificationStatus: string
}

const query = reactive<ArticleQuery>({ page: 1, pageSize: 20 })
const items = ref<AdminArticleView[]>([])
const total = ref(0)
const loading = ref(false)
const categories = ref<ArticleCategoryView[]>([])

const detailVisible = ref(false)
const detail = ref<AdminArticleDetail | null>(null)

const formVisible = ref(false)
const editingId = ref<string | null>(null)
const saving = ref(false)
const form = reactive<ArticleForm>({
  title: '',
  summary: '',
  content: '',
  categoryId: '',
  source: '',
  verificationStatus: 'UNVERIFIED',
})

const rejectVisible = ref(false)
const rejectTarget = ref<AdminArticleView | null>(null)
const rejectNote = ref('')
const rejectSaving = ref(false)

const STATUS_OPTIONS = [
  { value: 'PENDING', label: '待审核' },
  { value: 'PUBLISHED', label: '已发布' },
  { value: 'HIDDEN', label: '已下线' },
  { value: 'REJECTED', label: '已驳回' },
  { value: 'DRAFT', label: '草稿' },
] as const

const VERIFICATION_OPTIONS = [
  { value: 'UNVERIFIED', label: '待核实' },
  { value: 'VERIFIED', label: '已核实' },
] as const

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError || error instanceof Error ? error.message : fallback
}

function formatTime(value: string | null | undefined): string {
  return value ? value.slice(0, 16).replace('T', ' ') : '—'
}

async function loadArticles(): Promise<void> {
  loading.value = true
  try {
    const params = new URLSearchParams({
      page: String(query.page),
      pageSize: String(query.pageSize),
    })
    if (query.keyword) params.set('keyword', query.keyword)
    if (query.status) params.set('status', query.status)
    if (query.verificationStatus) params.set('verificationStatus', query.verificationStatus)
    if (!props.news && query.categorySlug) params.set('categorySlug', query.categorySlug)
    const result = await apiClient.get<
      PagedResult<AdminArticleView>,
      PagedResult<AdminArticleView>
    >(`${basePath}?${params.toString()}`)
    items.value = result.items
    total.value = result.total
  } catch (error) {
    ElMessage.error(errorMessage(error, `加载${pageTitle}列表失败`))
  } finally {
    loading.value = false
  }
}

async function loadCategories(): Promise<void> {
  if (props.news) return
  try {
    categories.value = await apiClient.get<ArticleCategoryView[], ArticleCategoryView[]>(
      '/culture/categories',
    )
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载文章分类失败'))
  }
}

function applyFilters(): void {
  query.page = 1
  void loadArticles()
}

async function openDetail(row: AdminArticleView): Promise<void> {
  try {
    detail.value = await apiClient.get<AdminArticleDetail, AdminArticleDetail>(
      `${basePath}/${row.id}`,
    )
    detailVisible.value = true
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载详情失败'))
  }
}

function resetForm(): void {
  editingId.value = null
  form.title = ''
  form.summary = ''
  form.content = ''
  form.categoryId = categories.value.find((item) => item.slug !== 'news')?.id ?? ''
  form.source = ''
  form.verificationStatus = 'UNVERIFIED'
}

function openCreate(): void {
  resetForm()
  formVisible.value = true
}

async function openEdit(row: AdminArticleView): Promise<void> {
  try {
    const data = await apiClient.get<AdminArticleDetail, AdminArticleDetail>(
      `${basePath}/${row.id}`,
    )
    editingId.value = data.id
    form.title = data.title
    form.summary = data.summary ?? ''
    form.content = data.content
    form.categoryId = data.categoryId
    form.source = data.source ?? ''
    form.verificationStatus = data.verificationStatus
    formVisible.value = true
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载数据失败'))
  }
}

async function submitForm(): Promise<void> {
  if (!form.title.trim() || !form.content.trim()) {
    ElMessage.warning('请填写标题和正文')
    return
  }
  if (form.verificationStatus === 'VERIFIED' && !form.source.trim()) {
    ElMessage.warning('标记已核实必须填写资料来源')
    return
  }
  saving.value = true
  try {
    const payload = {
      title: form.title.trim(),
      content: form.content.trim(),
      summary: form.summary.trim() || undefined,
      ...(props.news ? {} : { categoryId: form.categoryId }),
      source: form.source.trim() || undefined,
      verificationStatus: form.verificationStatus,
    }
    if (editingId.value) {
      await apiClient.put(`${basePath}/${editingId.value}`, payload)
      ElMessage.success('已更新')
    } else {
      await apiClient.post(basePath, payload)
      ElMessage.success('已创建，待审核')
    }
    formVisible.value = false
    await loadArticles()
  } catch (error) {
    ElMessage.error(errorMessage(error, '保存失败'))
  } finally {
    saving.value = false
  }
}

async function simpleAction(
  row: AdminArticleView,
  action: 'approve' | 'hide' | 'restore',
  label: string,
): Promise<void> {
  try {
    await ElMessageBox.confirm(`确认${label}「${row.title}」？`, '操作确认', {
      confirmButtonText: `确认${label}`,
      cancelButtonText: '取消',
      type: action === 'hide' ? 'warning' : 'success',
    })
  } catch {
    ElMessage.info('已取消操作')
    return
  }
  try {
    await apiClient.post(`${basePath}/${row.id}/${action}`, {})
    ElMessage.success(`${label}成功`)
    await loadArticles()
  } catch (error) {
    ElMessage.error(errorMessage(error, `${label}失败`))
  }
}

function openReject(row: AdminArticleView): void {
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
    await apiClient.post(`${basePath}/${rejectTarget.value.id}/reject`, {
      note: rejectNote.value.trim(),
    })
    ElMessage.success('已驳回')
    rejectVisible.value = false
    await loadArticles()
  } catch (error) {
    ElMessage.error(errorMessage(error, '驳回失败'))
  } finally {
    rejectSaving.value = false
  }
}

async function removeArticle(row: AdminArticleView): Promise<void> {
  try {
    await ElMessageBox.confirm(`确认删除「${row.title}」？`, '删除确认', {
      confirmButtonText: '确认删除',
      cancelButtonText: '取消',
      type: 'warning',
    })
  } catch {
    ElMessage.info('已取消删除')
    return
  }
  try {
    await apiClient.delete(`${basePath}/${row.id}`)
    ElMessage.success('已删除')
    await loadArticles()
  } catch (error) {
    ElMessage.error(errorMessage(error, '删除失败'))
  }
}

watch(
  () => [query.page, query.pageSize],
  () => void loadArticles(),
)

onMounted(() => {
  void Promise.all([loadArticles(), loadCategories()])
})
</script>

<template>
  <div>
    <PageHeader :title="pageTitle" :description="pageDescription" />

    <div class="admin-card">
      <div class="mb-4 flex flex-wrap items-end gap-3">
        <div class="w-full sm:w-48">
          <label class="mb-1 block text-xs text-ink-faint" for="article-keyword">关键词</label>
          <el-input
            id="article-keyword"
            v-model="query.keyword"
            placeholder="标题 / 摘要 / 来源"
            clearable
            @keyup.enter="applyFilters"
          />
        </div>
        <div class="w-full sm:w-32">
          <label class="mb-1 block text-xs text-ink-faint" for="article-status">状态</label>
          <el-select
            id="article-status"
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
        <div v-if="!props.news" class="w-full sm:w-32">
          <label class="mb-1 block text-xs text-ink-faint" for="article-category">分类</label>
          <el-select
            id="article-category"
            v-model="query.categorySlug"
            placeholder="全部"
            clearable
            class="w-full"
            @change="applyFilters"
          >
            <el-option
              v-for="category in categories"
              :key="category.slug"
              :label="category.name"
              :value="category.slug"
            />
          </el-select>
        </div>
        <div class="w-full sm:w-32">
          <label class="mb-1 block text-xs text-ink-faint" for="article-verify">核实状态</label>
          <el-select
            id="article-verify"
            v-model="query.verificationStatus"
            placeholder="全部"
            clearable
            class="w-full"
            @change="applyFilters"
          >
            <el-option
              v-for="option in VERIFICATION_OPTIONS"
              :key="option.value"
              :label="option.label"
              :value="option.value"
            />
          </el-select>
        </div>
        <el-button type="primary" @click="applyFilters">查询</el-button>
        <el-button type="success" @click="openCreate"
          >新建{{ pageTitle.replace('管理', '') }}</el-button
        >
      </div>

      <div class="table-scroll">
        <el-table v-loading="loading" :data="items" row-key="id" stripe>
          <el-table-column prop="title" label="标题" min-width="200" />
          <el-table-column v-if="!props.news" label="分类" min-width="120">
            <template #default="{ row }: { row: AdminArticleView }">
              {{ row.categoryName ?? '—' }}
            </template>
          </el-table-column>
          <el-table-column label="来源 / 核实" min-width="200">
            <template #default="{ row }: { row: AdminArticleView }">
              {{ row.source ?? '未标注来源' }}
              <StatusTag :status="row.verificationStatus" />
            </template>
          </el-table-column>
          <el-table-column label="浏览 / 发布" min-width="140">
            <template #default="{ row }: { row: AdminArticleView }">
              {{ row.viewCount }} / {{ formatTime(row.publishedAt) }}
            </template>
          </el-table-column>
          <el-table-column label="状态" width="100">
            <template #default="{ row }: { row: AdminArticleView }">
              <StatusTag :status="row.status" />
            </template>
          </el-table-column>
          <el-table-column label="操作" width="290" fixed="right">
            <template #default="{ row }: { row: AdminArticleView }">
              <el-button link type="primary" @click="openDetail(row)">详情</el-button>
              <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
              <el-button
                v-if="row.status === 'DRAFT' || row.status === 'PENDING'"
                link
                type="primary"
                @click="simpleAction(row, 'approve', '通过')"
              >
                通过
              </el-button>
              <el-button
                v-if="row.status === 'DRAFT' || row.status === 'PENDING'"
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
                @click="simpleAction(row, 'hide', '下线')"
              >
                下线
              </el-button>
              <el-button
                v-if="row.status === 'HIDDEN' || row.status === 'REJECTED'"
                link
                type="primary"
                @click="simpleAction(row, 'restore', '恢复')"
              >
                恢复
              </el-button>
              <el-button link type="danger" @click="removeArticle(row)">删除</el-button>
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

    <el-drawer v-model="detailVisible" title="详情" size="min(600px, 94vw)">
      <template v-if="detail">
        <dl class="space-y-3 text-sm">
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">标题</dt>
            <dd>{{ detail.title }}</dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">分类 / 状态</dt>
            <dd>{{ detail.categoryName ?? '—' }} <StatusTag :status="detail.status" /></dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">来源 / 核实</dt>
            <dd>
              {{ detail.source ?? '未标注来源' }}
              <StatusTag :status="detail.verificationStatus" />
            </dd>
          </div>
          <div v-if="detail.summary" class="border-b border-line pb-2">
            <dt class="mb-1 text-ink-faint">摘要</dt>
            <dd class="whitespace-pre-wrap">{{ detail.summary }}</dd>
          </div>
          <div class="border-b border-line pb-2">
            <dt class="mb-1 text-ink-faint">正文</dt>
            <dd class="whitespace-pre-wrap">{{ detail.content }}</dd>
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

    <el-dialog
      v-model="formVisible"
      :title="`${editingId ? '编辑' : '新建'}${pageTitle.replace('管理', '')}`"
      width="min(640px, 94vw)"
    >
      <el-form label-position="top">
        <el-form-item label="标题" required>
          <el-input v-model="form.title" maxlength="256" />
        </el-form-item>
        <el-form-item v-if="!props.news" label="分类">
          <el-select v-model="form.categoryId" class="w-full">
            <el-option
              v-for="category in categories"
              :key="category.id"
              :label="category.name"
              :value="category.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="摘要">
          <el-input v-model="form.summary" type="textarea" :rows="2" maxlength="2000" />
        </el-form-item>
        <el-form-item label="正文" required>
          <el-input v-model="form.content" type="textarea" :rows="8" maxlength="50000" />
        </el-form-item>
        <el-form-item label="资料来源">
          <el-input v-model="form.source" maxlength="512" placeholder="如：某某县志 / 官方公告" />
        </el-form-item>
        <el-form-item label="核实状态">
          <el-select v-model="form.verificationStatus" class="w-full">
            <el-option
              v-for="option in VERIFICATION_OPTIONS"
              :key="option.value"
              :label="option.label"
              :value="option.value"
            />
          </el-select>
        </el-form-item>
      </el-form>
      <p class="text-xs text-ink-faint">
        服务端纪律：标记「已核实」必须填写资料来源；不编造史料。新闻强制归入 news 分类。
      </p>
      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submitForm">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="rejectVisible" title="驳回" width="min(480px, 92vw)">
      <label class="mb-1 block text-xs text-ink-faint" for="article-reject-note"
        >驳回原因（必填）</label
      >
      <el-input
        id="article-reject-note"
        v-model="rejectNote"
        type="textarea"
        :rows="4"
        placeholder="请说明内容或来源存在的问题"
      />
      <template #footer>
        <el-button @click="rejectVisible = false">取消</el-button>
        <el-button type="danger" :loading="rejectSaving" @click="submitReject">确认驳回</el-button>
      </template>
    </el-dialog>
  </div>
</template>
