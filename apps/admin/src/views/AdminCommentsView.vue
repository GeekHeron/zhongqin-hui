<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  ApiError,
  type AdminCommentDetail,
  type AdminCommentView,
  type PagedResult,
} from '@zqh/shared-types'
import { apiClient } from '@zqh/api-client'
import PageHeader from '../components/PageHeader.vue'
import PaginationBar from '../components/PaginationBar.vue'
import StatusTag from '../components/StatusTag.vue'

interface CommentQuery {
  page: number
  pageSize: number
  keyword?: string
  status?: string
  postId?: string
  province?: string
}

const query = reactive<CommentQuery>({ page: 1, pageSize: 20 })
const items = ref<AdminCommentView[]>([])
const total = ref(0)
const loading = ref(false)

const detailVisible = ref(false)
const detail = ref<AdminCommentDetail | null>(null)

const STATUS_OPTIONS = [
  { value: 'PENDING', label: '待审核' },
  { value: 'PUBLISHED', label: '已发布' },
  { value: 'HIDDEN', label: '已隐藏' },
] as const

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError || error instanceof Error ? error.message : fallback
}

function formatTime(value: string | null | undefined): string {
  return value ? value.slice(0, 16).replace('T', ' ') : '—'
}

async function loadComments(): Promise<void> {
  loading.value = true
  try {
    const params = new URLSearchParams({
      page: String(query.page),
      pageSize: String(query.pageSize),
    })
    if (query.keyword) params.set('keyword', query.keyword)
    if (query.status) params.set('status', query.status)
    if (query.postId) params.set('postId', query.postId)
    if (query.province) params.set('province', query.province)
    const result = await apiClient.get<
      PagedResult<AdminCommentView>,
      PagedResult<AdminCommentView>
    >(`/admin/comments?${params.toString()}`)
    items.value = result.items
    total.value = result.total
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载评论列表失败'))
  } finally {
    loading.value = false
  }
}

function applyFilters(): void {
  query.page = 1
  void loadComments()
}

async function openDetail(row: AdminCommentView): Promise<void> {
  try {
    detail.value = await apiClient.get<AdminCommentDetail, AdminCommentDetail>(
      `/admin/comments/${row.id}`,
    )
    detailVisible.value = true
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载评论详情失败'))
  }
}

async function action(
  row: AdminCommentView,
  name: 'approve' | 'hide' | 'restore',
  label: string,
): Promise<void> {
  try {
    await ElMessageBox.confirm(`确认${label}该评论？`, '操作确认', {
      confirmButtonText: `确认${label}`,
      cancelButtonText: '取消',
      type: name === 'hide' ? 'warning' : 'success',
    })
  } catch {
    ElMessage.info('已取消操作')
    return
  }
  try {
    await apiClient.post(`/admin/comments/${row.id}/${name}`, {})
    ElMessage.success(`${label}成功`)
    await loadComments()
  } catch (error) {
    ElMessage.error(errorMessage(error, `${label}失败`))
  }
}

async function deleteComment(row: AdminCommentView): Promise<void> {
  try {
    await ElMessageBox.confirm('确认删除该评论？删除后同步递减动态评论数。', '删除确认', {
      confirmButtonText: '确认删除',
      cancelButtonText: '取消',
      type: 'warning',
    })
  } catch {
    ElMessage.info('已取消删除')
    return
  }
  try {
    await apiClient.delete(`/admin/comments/${row.id}`)
    ElMessage.success('评论已删除')
    await loadComments()
  } catch (error) {
    ElMessage.error(errorMessage(error, '删除评论失败'))
  }
}

watch(
  () => [query.page, query.pageSize],
  () => void loadComments(),
)

onMounted(() => void loadComments())
</script>

<template>
  <div>
    <PageHeader
      title="评论管理"
      description="评论审核、隐藏与删除；按关联动态的数据范围过滤，操作写入审计日志"
    />

    <div class="admin-card">
      <div class="mb-4 flex flex-wrap items-end gap-3">
        <div class="w-full sm:w-48">
          <label class="mb-1 block text-xs text-ink-faint" for="comment-keyword">关键词</label>
          <el-input
            id="comment-keyword"
            v-model="query.keyword"
            placeholder="评论内容"
            clearable
            @keyup.enter="applyFilters"
          />
        </div>
        <div class="w-full sm:w-32">
          <label class="mb-1 block text-xs text-ink-faint" for="comment-status">状态</label>
          <el-select
            id="comment-status"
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
        <div class="w-full sm:w-52">
          <label class="mb-1 block text-xs text-ink-faint" for="comment-post">动态 ID</label>
          <el-input
            id="comment-post"
            v-model="query.postId"
            placeholder="按动态 ID 过滤"
            clearable
            @keyup.enter="applyFilters"
          />
        </div>
        <div class="w-full sm:w-36">
          <label class="mb-1 block text-xs text-ink-faint" for="comment-province">省份</label>
          <el-input
            id="comment-province"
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
          <el-table-column label="评论内容" min-width="260">
            <template #default="{ row }: { row: AdminCommentView }">
              <p>{{ row.content }}</p>
              <p v-if="row.parentContent" class="text-xs text-ink-faint">
                回复：{{ row.parentContent }}
              </p>
            </template>
          </el-table-column>
          <el-table-column label="评论人" min-width="120">
            <template #default="{ row }: { row: AdminCommentView }">
              {{ row.userName }}
            </template>
          </el-table-column>
          <el-table-column label="所属动态" min-width="180">
            <template #default="{ row }: { row: AdminCommentView }">
              {{ row.postTitle ?? '—' }}
            </template>
          </el-table-column>
          <el-table-column label="状态" width="100">
            <template #default="{ row }: { row: AdminCommentView }">
              <StatusTag :status="row.status" />
            </template>
          </el-table-column>
          <el-table-column label="时间" min-width="150">
            <template #default="{ row }: { row: AdminCommentView }">
              <span class="text-xs text-ink-faint">{{ formatTime(row.createdAt) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="250" fixed="right">
            <template #default="{ row }: { row: AdminCommentView }">
              <el-button link type="primary" @click="openDetail(row)">详情</el-button>
              <el-button
                v-if="row.status === 'PENDING'"
                link
                type="primary"
                @click="action(row, 'approve', '通过')"
              >
                通过
              </el-button>
              <el-button
                v-if="row.status === 'PUBLISHED'"
                link
                type="warning"
                @click="action(row, 'hide', '隐藏')"
              >
                隐藏
              </el-button>
              <el-button
                v-if="row.status === 'HIDDEN'"
                link
                type="primary"
                @click="action(row, 'restore', '恢复')"
              >
                恢复
              </el-button>
              <el-button link type="danger" @click="deleteComment(row)">删除</el-button>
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

    <el-drawer v-model="detailVisible" title="评论详情" size="min(520px, 94vw)">
      <template v-if="detail">
        <dl class="space-y-3 text-sm">
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">评论人</dt>
            <dd>{{ detail.userName }}</dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">所属动态</dt>
            <dd>{{ detail.postTitle ?? '—' }}</dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">状态 / 时间</dt>
            <dd><StatusTag :status="detail.status" /> {{ formatTime(detail.createdAt) }}</dd>
          </div>
          <div v-if="detail.parentContent" class="border-b border-line pb-2">
            <dt class="mb-1 text-ink-faint">回复对象</dt>
            <dd class="whitespace-pre-wrap">{{ detail.parentContent }}</dd>
          </div>
          <div class="border-b border-line pb-2">
            <dt class="mb-1 text-ink-faint">评论内容</dt>
            <dd class="whitespace-pre-wrap">{{ detail.content }}</dd>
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
  </div>
</template>
