<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  ApiError,
  type AdminNotificationDetail,
  type AdminNotificationView,
  type AdminUserView,
  type PagedResult,
} from '@zqh/shared-types'
import { apiClient } from '@zqh/api-client'
import PageHeader from '../components/PageHeader.vue'
import PaginationBar from '../components/PaginationBar.vue'
import StatusTag from '../components/StatusTag.vue'

interface NotificationQuery {
  page: number
  pageSize: number
  keyword?: string
  userId?: string
  type?: string
  isRead?: boolean
}

interface NotificationForm {
  userId: string
  type: string
  title: string
  content: string
  relatedType: string
  relatedId: string
}

const query = reactive<NotificationQuery>({ page: 1, pageSize: 20 })
const items = ref<AdminNotificationView[]>([])
const total = ref(0)
const loading = ref(false)
const users = ref<AdminUserView[]>([])
const selectedIds = ref<string[]>([])

const detailVisible = ref(false)
const detail = ref<AdminNotificationDetail | null>(null)

const formVisible = ref(false)
const editingId = ref<string | null>(null)
const saving = ref(false)
const form = reactive<NotificationForm>({
  userId: '',
  type: 'SYSTEM',
  title: '',
  content: '',
  relatedType: '',
  relatedId: '',
})

const TYPE_LABELS: Record<string, string> = {
  SYSTEM: '系统通知',
  COMMENT: '评论提醒',
  LIKE: '点赞提醒',
  AUDIT: '审核结果',
  EVENT: '活动通知',
  ORGANIZATION: '组织通知',
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError || error instanceof Error ? error.message : fallback
}

function formatTime(value: string | null | undefined): string {
  return value ? value.slice(0, 16).replace('T', ' ') : '—'
}

async function loadNotifications(): Promise<void> {
  loading.value = true
  try {
    const params = new URLSearchParams({
      page: String(query.page),
      pageSize: String(query.pageSize),
    })
    if (query.keyword) params.set('keyword', query.keyword)
    if (query.userId) params.set('userId', query.userId)
    if (query.type) params.set('type', query.type)
    if (query.isRead !== undefined) params.set('isRead', String(query.isRead))
    const result = await apiClient.get<
      PagedResult<AdminNotificationView>,
      PagedResult<AdminNotificationView>
    >(`/admin/notifications?${params.toString()}`)
    items.value = result.items
    total.value = result.total
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载通知列表失败'))
  } finally {
    loading.value = false
  }
}

async function loadUsers(): Promise<void> {
  try {
    const result = await apiClient.get<PagedResult<AdminUserView>, PagedResult<AdminUserView>>(
      '/admin/users?page=1&pageSize=100',
    )
    users.value = result.items
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载用户选项失败'))
  }
}

function applyFilters(): void {
  query.page = 1
  void loadNotifications()
}

async function openDetail(row: AdminNotificationView): Promise<void> {
  try {
    detail.value = await apiClient.get<AdminNotificationDetail, AdminNotificationDetail>(
      `/admin/notifications/${row.id}`,
    )
    detailVisible.value = true
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载通知详情失败'))
  }
}

function resetForm(): void {
  editingId.value = null
  form.userId = users.value[0]?.id ?? ''
  form.type = 'SYSTEM'
  form.title = ''
  form.content = ''
  form.relatedType = ''
  form.relatedId = ''
}

function openCreate(): void {
  resetForm()
  formVisible.value = true
}

async function openEdit(row: AdminNotificationView): Promise<void> {
  try {
    const data = await apiClient.get<AdminNotificationDetail, AdminNotificationDetail>(
      `/admin/notifications/${row.id}`,
    )
    editingId.value = data.id
    form.userId = data.userId
    form.type = data.type
    form.title = data.title
    form.content = data.content
    form.relatedType = data.relatedType ?? ''
    form.relatedId = data.relatedId ?? ''
    formVisible.value = true
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载通知数据失败'))
  }
}

async function submitForm(): Promise<void> {
  if (!form.userId || !form.title.trim() || !form.content.trim()) {
    ElMessage.warning('请选择接收用户并填写标题与内容')
    return
  }
  saving.value = true
  try {
    const payload = {
      userId: form.userId,
      type: form.type,
      title: form.title.trim(),
      content: form.content.trim(),
      relatedType: form.relatedType.trim() || undefined,
      relatedId: form.relatedId || undefined,
    }
    if (editingId.value) {
      await apiClient.put(`/admin/notifications/${editingId.value}`, {
        title: payload.title,
        content: payload.content,
      })
      ElMessage.success('通知已更新')
    } else {
      await apiClient.post('/admin/notifications', payload)
      ElMessage.success('通知已发送')
    }
    formVisible.value = false
    await loadNotifications()
  } catch (error) {
    ElMessage.error(errorMessage(error, '保存通知失败'))
  } finally {
    saving.value = false
  }
}

async function markRead(ids: string[], isRead: boolean): Promise<void> {
  if (ids.length === 0) {
    ElMessage.warning('请先选择通知')
    return
  }
  try {
    const result = await apiClient.post<{ updated: number }, { updated: number }>(
      '/admin/notifications/mark-read',
      { ids, isRead },
    )
    ElMessage.success(`已${isRead ? '标记已读' : '标记未读'} ${result.updated} 条`)
    selectedIds.value = []
    await loadNotifications()
  } catch (error) {
    ElMessage.error(errorMessage(error, '标记失败'))
  }
}

async function deleteNotification(row: AdminNotificationView): Promise<void> {
  try {
    await ElMessageBox.confirm(`确认删除通知「${row.title}」？此操作不可恢复。`, '删除确认', {
      confirmButtonText: '确认删除',
      cancelButtonText: '取消',
      type: 'warning',
    })
  } catch {
    ElMessage.info('已取消删除')
    return
  }
  try {
    await apiClient.delete(`/admin/notifications/${row.id}`)
    ElMessage.success('通知已删除')
    await loadNotifications()
  } catch (error) {
    ElMessage.error(errorMessage(error, '删除通知失败'))
  }
}

watch(
  () => [query.page, query.pageSize],
  () => void loadNotifications(),
)

onMounted(() => {
  void Promise.all([loadNotifications(), loadUsers()])
})
</script>

<template>
  <div>
    <PageHeader
      title="消息通知管理"
      description="站内通知的发送、编辑、已读状态与清理；按用户归属控制可见范围，操作写入审计日志"
    />

    <div class="admin-card">
      <div class="mb-4 flex flex-wrap items-end gap-3">
        <div class="w-full sm:w-48">
          <label class="mb-1 block text-xs text-ink-faint" for="notify-keyword">关键词</label>
          <el-input
            id="notify-keyword"
            v-model="query.keyword"
            placeholder="标题 / 内容"
            clearable
            @keyup.enter="applyFilters"
          />
        </div>
        <div class="w-full sm:w-44">
          <label class="mb-1 block text-xs text-ink-faint" for="notify-user">接收用户</label>
          <el-select
            id="notify-user"
            v-model="query.userId"
            placeholder="全部用户"
            clearable
            filterable
            class="w-full"
            @change="applyFilters"
          >
            <el-option
              v-for="user in users"
              :key="user.id"
              :label="user.username"
              :value="user.id"
            />
          </el-select>
        </div>
        <div class="w-full sm:w-32">
          <label class="mb-1 block text-xs text-ink-faint" for="notify-type">类型</label>
          <el-select
            id="notify-type"
            v-model="query.type"
            placeholder="全部"
            clearable
            class="w-full"
            @change="applyFilters"
          >
            <el-option
              v-for="(label, value) in TYPE_LABELS"
              :key="value"
              :label="label"
              :value="value"
            />
          </el-select>
        </div>
        <div class="w-full sm:w-32">
          <label class="mb-1 block text-xs text-ink-faint" for="notify-read">已读</label>
          <el-select
            id="notify-read"
            v-model="query.isRead"
            placeholder="全部"
            clearable
            class="w-full"
            @change="applyFilters"
          >
            <el-option label="已读" :value="true" />
            <el-option label="未读" :value="false" />
          </el-select>
        </div>
        <el-button type="primary" @click="applyFilters">查询</el-button>
        <el-button type="success" @click="openCreate">发送通知</el-button>
      </div>

      <div class="mb-3 flex flex-wrap items-center gap-2">
        <el-button
          :disabled="!selectedIds.length"
          type="primary"
          @click="markRead(selectedIds, true)"
        >
          批量标记已读
        </el-button>
        <el-button :disabled="!selectedIds.length" @click="markRead(selectedIds, false)">
          批量标记未读
        </el-button>
        <span class="text-xs text-ink-faint">已选择 {{ selectedIds.length }} 条</span>
      </div>

      <div class="table-scroll">
        <el-table
          v-loading="loading"
          :data="items"
          row-key="id"
          stripe
          @selection-change="
            (rows: AdminNotificationView[]) => (selectedIds = rows.map((row) => row.id))
          "
        >
          <el-table-column type="selection" width="48" />
          <el-table-column prop="title" label="标题" min-width="180" />
          <el-table-column label="类型 / 接收人" min-width="150">
            <template #default="{ row }: { row: AdminNotificationView }">
              {{ TYPE_LABELS[row.type] ?? row.type }} / {{ row.username ?? '—' }}
            </template>
          </el-table-column>
          <el-table-column label="内容" min-width="240">
            <template #default="{ row }: { row: AdminNotificationView }">
              {{ row.content }}
            </template>
          </el-table-column>
          <el-table-column label="状态" width="100">
            <template #default="{ row }: { row: AdminNotificationView }">
              <StatusTag :status="row.isRead ? 'READ' : 'UNREAD'" />
            </template>
          </el-table-column>
          <el-table-column label="时间" min-width="150">
            <template #default="{ row }: { row: AdminNotificationView }">
              <span class="text-xs text-ink-faint">{{ formatTime(row.createdAt) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="230" fixed="right">
            <template #default="{ row }: { row: AdminNotificationView }">
              <el-button link type="primary" @click="openDetail(row)">详情</el-button>
              <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
              <el-button v-if="!row.isRead" link type="primary" @click="markRead([row.id], true)">
                标记已读
              </el-button>
              <el-button v-else link @click="markRead([row.id], false)">标记未读</el-button>
              <el-button link type="danger" @click="deleteNotification(row)">删除</el-button>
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

    <el-drawer v-model="detailVisible" title="通知详情" size="min(560px, 94vw)">
      <template v-if="detail">
        <dl class="space-y-3 text-sm">
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">标题 / 状态</dt>
            <dd>{{ detail.title }} <StatusTag :status="detail.isRead ? 'READ' : 'UNREAD'" /></dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">类型 / 接收人</dt>
            <dd>{{ TYPE_LABELS[detail.type] ?? detail.type }} / {{ detail.username ?? '—' }}</dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">关联对象</dt>
            <dd>{{ detail.relatedType ?? '—' }} / {{ detail.relatedId ?? '—' }}</dd>
          </div>
          <div class="border-b border-line pb-2">
            <dt class="mb-1 text-ink-faint">通知内容</dt>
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

    <el-dialog
      v-model="formVisible"
      :title="`${editingId ? '编辑' : '发送'}通知`"
      width="min(600px, 94vw)"
    >
      <el-form label-position="top">
        <el-form-item label="接收用户" required>
          <el-select
            v-model="form.userId"
            placeholder="请选择用户"
            filterable
            :disabled="!!editingId"
            class="w-full"
          >
            <el-option
              v-for="user in users"
              :key="user.id"
              :label="user.username"
              :value="user.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="通知类型" required>
          <el-select v-model="form.type" class="w-full" :disabled="!!editingId">
            <el-option
              v-for="(label, value) in TYPE_LABELS"
              :key="value"
              :label="label"
              :value="value"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="标题" required>
          <el-input v-model="form.title" maxlength="256" />
        </el-form-item>
        <el-form-item label="内容" required>
          <el-input v-model="form.content" type="textarea" :rows="6" maxlength="10000" />
        </el-form-item>
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <el-form-item label="关联类型">
            <el-input v-model="form.relatedType" maxlength="64" placeholder="如：POST" />
          </el-form-item>
          <el-form-item label="关联 ID">
            <el-input v-model="form.relatedId" placeholder="UUID" />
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
