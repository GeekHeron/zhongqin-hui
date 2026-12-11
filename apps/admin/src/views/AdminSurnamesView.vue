<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import {
  ApiError,
  type AdminSurnameDetail,
  type AdminSurnameView,
  type CreateSurnameRequest,
  type PagedResult,
  type UpdateSurnameRequest,
} from '@zqh/shared-types'
import { apiClient } from '@zqh/api-client'
import PageHeader from '../components/PageHeader.vue'
import PaginationBar from '../components/PaginationBar.vue'
import StatusTag from '../components/StatusTag.vue'

interface SurnameQuery {
  page: number
  pageSize: number
  keyword?: string
  verificationStatus?: 'VERIFIED' | 'PENDING' | 'UNVERIFIED'
  status?: 'ACTIVE' | 'INACTIVE'
  hasSource?: 'true' | 'false'
}

const query = reactive<SurnameQuery>({ page: 1, pageSize: 20 })
const items = ref<AdminSurnameView[]>([])
const total = ref(0)
const loading = ref(false)

const formVisible = ref(false)
const formSaving = ref(false)
const formRef = ref<FormInstance>()
const editingId = ref<string | null>(null)
const form = reactive({
  name: '',
  pinyin: '',
  origin: '',
  history: '',
  hallNames: '',
  ancestralSeats: '',
  generationPoems: '',
  source: '',
  verificationStatus: 'UNVERIFIED',
  status: 'ACTIVE',
  sortOrder: 0,
})

const detailVisible = ref(false)
const detail = ref<AdminSurnameDetail | null>(null)

const VERIFICATION_OPTIONS = [
  { value: 'UNVERIFIED', label: '待核实' },
  { value: 'PENDING', label: '核实中' },
  { value: 'VERIFIED', label: '已核实' },
] as const

const STATUS_OPTIONS = [
  { value: 'ACTIVE', label: '启用' },
  { value: 'INACTIVE', label: '停用' },
] as const

const SOURCE_OPTIONS = [
  { value: 'true', label: '有来源' },
  { value: 'false', label: '无来源' },
] as const

const formRules: FormRules = {
  name: [
    { required: true, message: '请输入姓氏', trigger: 'blur' },
    { pattern: /^[\u4e00-\u9fa5]{1,4}$/, message: '姓氏应为 1-4 个汉字', trigger: 'blur' },
  ],
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError || error instanceof Error ? error.message : fallback
}

function splitList(value: string): string[] {
  return value
    .split(/[,，、\n]/)
    .map((item) => item.trim())
    .filter(Boolean)
}

function joinList(values: string[]): string {
  return values.join('、')
}

async function loadSurnames(): Promise<void> {
  loading.value = true
  try {
    const params = new URLSearchParams({
      page: String(query.page),
      pageSize: String(query.pageSize),
    })
    if (query.keyword) params.set('keyword', query.keyword)
    if (query.verificationStatus) params.set('verificationStatus', query.verificationStatus)
    if (query.status) params.set('status', query.status)
    if (query.hasSource) params.set('hasSource', query.hasSource)

    const result = await apiClient.get<
      PagedResult<AdminSurnameView>,
      PagedResult<AdminSurnameView>
    >(`/admin/surnames?${params.toString()}`)
    items.value = result.items
    total.value = result.total
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载姓氏列表失败'))
  } finally {
    loading.value = false
  }
}

function applyFilters(): void {
  query.page = 1
  void loadSurnames()
}

function resetForm(): void {
  form.name = ''
  form.pinyin = ''
  form.origin = ''
  form.history = ''
  form.hallNames = ''
  form.ancestralSeats = ''
  form.generationPoems = ''
  form.source = ''
  form.verificationStatus = 'UNVERIFIED'
  form.status = 'ACTIVE'
  form.sortOrder = 0
}

function openCreate(): void {
  editingId.value = null
  resetForm()
  formVisible.value = true
}

function openEdit(row: AdminSurnameView): void {
  editingId.value = row.id
  form.name = row.name
  form.pinyin = row.pinyin ?? ''
  form.origin = row.origin ?? ''
  form.history = row.history ?? ''
  form.hallNames = joinList(row.hallNames)
  form.ancestralSeats = joinList(row.ancestralSeats)
  form.generationPoems = joinList(row.generationPoems)
  form.source = row.source ?? ''
  form.verificationStatus = row.verificationStatus
  form.status = row.status
  form.sortOrder = row.sortOrder
  formVisible.value = true
}

function hasHistoricalContent(): boolean {
  return Boolean(
    form.origin.trim() ||
    form.history.trim() ||
    splitList(form.hallNames).length ||
    splitList(form.ancestralSeats).length ||
    splitList(form.generationPoems).length,
  )
}

async function submitForm(): Promise<void> {
  if (!formRef.value) return
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return
  if ((hasHistoricalContent() || form.verificationStatus === 'VERIFIED') && !form.source.trim()) {
    ElMessage.warning('史料内容或“已核实”状态必须填写资料来源')
    return
  }

  formSaving.value = true
  try {
    const payload = {
      pinyin: form.pinyin,
      origin: form.origin,
      history: form.history,
      hallNames: splitList(form.hallNames),
      ancestralSeats: splitList(form.ancestralSeats),
      generationPoems: splitList(form.generationPoems),
      source: form.source,
      verificationStatus: form.verificationStatus,
      status: form.status,
      sortOrder: form.sortOrder,
    }
    if (editingId.value) {
      await apiClient.put<AdminSurnameDetail, AdminSurnameDetail>(
        `/admin/surnames/${editingId.value}`,
        payload as UpdateSurnameRequest,
      )
      ElMessage.success('姓氏已更新')
    } else {
      await apiClient.post<AdminSurnameDetail, AdminSurnameDetail>('/admin/surnames', {
        ...payload,
        name: form.name,
      } as CreateSurnameRequest)
      ElMessage.success('姓氏已创建')
    }
    formVisible.value = false
    await loadSurnames()
  } catch (error) {
    ElMessage.error(errorMessage(error, '保存姓氏失败'))
  } finally {
    formSaving.value = false
  }
}

async function openDetail(row: AdminSurnameView): Promise<void> {
  try {
    detail.value = await apiClient.get<AdminSurnameDetail, AdminSurnameDetail>(
      `/admin/surnames/${row.id}`,
    )
    detailVisible.value = true
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载姓氏详情失败'))
  }
}

async function deleteSurname(row: AdminSurnameView): Promise<void> {
  if (row.clanCount > 0 || row.organizationCount > 0) {
    ElMessage.warning('该姓氏已关联家族或组织，请先处理关联数据')
    return
  }
  try {
    await ElMessageBox.confirm(
      `确认删除姓氏「${row.name}」？删除后前台将不再展示该姓氏。`,
      '删除确认',
      { confirmButtonText: '确认删除', cancelButtonText: '取消', type: 'warning' },
    )
  } catch {
    ElMessage.info('已取消删除')
    return
  }
  try {
    await apiClient.delete(`/admin/surnames/${row.id}`)
    ElMessage.success('姓氏已删除')
    await loadSurnames()
  } catch (error) {
    ElMessage.error(errorMessage(error, '删除姓氏失败'))
  }
}

watch(
  () => [query.page, query.pageSize],
  () => void loadSurnames(),
)

onMounted(() => void loadSurnames())
</script>

<template>
  <div>
    <PageHeader
      title="姓氏管理"
      description="史料字段必须标注来源；无来源内容一律保持待核实，不对外呈现为史实"
    >
      <template #actions>
        <el-button type="primary" @click="openCreate">新建姓氏</el-button>
      </template>
    </PageHeader>

    <div class="admin-card">
      <div class="mb-4 flex flex-wrap items-end gap-3">
        <div class="w-full sm:w-56">
          <label class="mb-1 block text-xs text-ink-faint" for="surname-keyword">关键词</label>
          <el-input
            id="surname-keyword"
            v-model="query.keyword"
            placeholder="姓氏 / 拼音 / 来源"
            clearable
            @keyup.enter="applyFilters"
          />
        </div>
        <div class="w-full sm:w-36">
          <label class="mb-1 block text-xs text-ink-faint" for="surname-verification"
            >核实状态</label
          >
          <el-select
            id="surname-verification"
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
        <div class="w-full sm:w-32">
          <label class="mb-1 block text-xs text-ink-faint" for="surname-status">状态</label>
          <el-select
            id="surname-status"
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
          <label class="mb-1 block text-xs text-ink-faint" for="surname-source">来源</label>
          <el-select
            id="surname-source"
            v-model="query.hasSource"
            placeholder="全部"
            clearable
            class="w-full"
            @change="applyFilters"
          >
            <el-option
              v-for="option in SOURCE_OPTIONS"
              :key="option.value"
              :label="option.label"
              :value="option.value"
            />
          </el-select>
        </div>
        <el-button type="primary" @click="applyFilters">查询</el-button>
      </div>

      <div class="table-scroll">
        <el-table v-loading="loading" :data="items" row-key="id" stripe>
          <el-table-column prop="name" label="姓氏" width="90" />
          <el-table-column label="拼音" width="100">
            <template #default="{ row }: { row: AdminSurnameView }">
              {{ row.pinyin ?? '—' }}
            </template>
          </el-table-column>
          <el-table-column label="来源" min-width="180">
            <template #default="{ row }: { row: AdminSurnameView }">
              <span v-if="row.source" class="text-ink-soft">{{ row.source }}</span>
              <el-tag v-else type="warning" size="small">未标注</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="核实" width="100">
            <template #default="{ row }: { row: AdminSurnameView }">
              <StatusTag :status="row.verificationStatus" />
            </template>
          </el-table-column>
          <el-table-column label="状态" width="90">
            <template #default="{ row }: { row: AdminSurnameView }">
              <StatusTag :status="row.status" />
            </template>
          </el-table-column>
          <el-table-column label="家族 / 组织" width="120">
            <template #default="{ row }: { row: AdminSurnameView }">
              {{ row.clanCount }} / {{ row.organizationCount }}
            </template>
          </el-table-column>
          <el-table-column label="排序" width="80">
            <template #default="{ row }: { row: AdminSurnameView }">
              {{ row.sortOrder }}
            </template>
          </el-table-column>
          <el-table-column label="浏览" width="80">
            <template #default="{ row }: { row: AdminSurnameView }">
              {{ row.viewCount }}
            </template>
          </el-table-column>
          <el-table-column label="操作" width="190" fixed="right">
            <template #default="{ row }: { row: AdminSurnameView }">
              <el-button link type="primary" @click="openDetail(row)">详情</el-button>
              <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
              <el-button
                link
                type="danger"
                :disabled="row.clanCount > 0 || row.organizationCount > 0"
                @click="deleteSurname(row)"
              >
                删除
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

    <el-dialog
      v-model="formVisible"
      :title="editingId ? `编辑姓氏 · ${form.name}` : '新建姓氏'"
      width="min(760px, 94vw)"
    >
      <el-form ref="formRef" :model="form" :rules="formRules" label-position="top">
        <div class="grid grid-cols-2 gap-4">
          <el-form-item label="姓氏" prop="name">
            <el-input v-model="form.name" :disabled="Boolean(editingId)" placeholder="张" />
          </el-form-item>
          <el-form-item label="拼音">
            <el-input v-model="form.pinyin" placeholder="ZHANG" />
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
          <el-form-item label="状态">
            <el-select v-model="form.status" class="w-full">
              <el-option
                v-for="option in STATUS_OPTIONS"
                :key="option.value"
                :label="option.label"
                :value="option.value"
              />
            </el-select>
          </el-form-item>
        </div>

        <el-form-item label="资料来源">
          <el-input
            v-model="form.source"
            placeholder="如：《元和姓纂》卷五；录入史料或标记已核实时必填"
          />
        </el-form-item>
        <el-alert
          type="warning"
          :closable="false"
          title="没有可靠来源的起源、历史、堂号、郡望、字辈不得录入；已核实状态必须有来源"
          class="mb-4"
        />

        <el-form-item label="起源">
          <el-input v-model="form.origin" type="textarea" :rows="3" />
        </el-form-item>
        <el-form-item label="历史">
          <el-input v-model="form.history" type="textarea" :rows="3" />
        </el-form-item>
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <el-form-item label="堂号（顿号分隔）">
            <el-input v-model="form.hallNames" placeholder="清河堂、百忍堂" />
          </el-form-item>
          <el-form-item label="郡望（顿号分隔）">
            <el-input v-model="form.ancestralSeats" placeholder="清河郡" />
          </el-form-item>
          <el-form-item label="字辈（顿号分隔）">
            <el-input v-model="form.generationPoems" placeholder="字辈内容" />
          </el-form-item>
        </div>
        <el-form-item label="排序值">
          <el-input-number v-model="form.sortOrder" :min="0" :max="9999" class="w-full" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="formSaving" @click="submitForm">保存</el-button>
      </template>
    </el-dialog>

    <el-drawer v-model="detailVisible" title="姓氏详情" size="min(560px, 94vw)">
      <template v-if="detail">
        <dl class="space-y-3 text-sm">
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">姓氏</dt>
            <dd>{{ detail.name }}（{{ detail.pinyin ?? '无拼音' }}）</dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">核实状态</dt>
            <dd><StatusTag :status="detail.verificationStatus" /></dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">状态</dt>
            <dd><StatusTag :status="detail.status" /></dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">关联家族 / 组织</dt>
            <dd>{{ detail.clanCount }} / {{ detail.organizationCount }}</dd>
          </div>
          <div v-if="detail.source" class="border-b border-line pb-2">
            <dt class="mb-1 text-ink-faint">资料来源</dt>
            <dd class="whitespace-pre-wrap">{{ detail.source }}</dd>
          </div>
          <div v-if="detail.origin" class="border-b border-line pb-2">
            <dt class="mb-1 text-ink-faint">起源</dt>
            <dd class="whitespace-pre-wrap">{{ detail.origin }}</dd>
          </div>
          <div v-if="detail.history" class="border-b border-line pb-2">
            <dt class="mb-1 text-ink-faint">历史</dt>
            <dd class="whitespace-pre-wrap">{{ detail.history }}</dd>
          </div>
        </dl>

        <div v-if="detail.hallNames.length" class="mt-5">
          <h4 class="font-serif text-base">堂号</h4>
          <div class="mt-2 flex flex-wrap gap-2">
            <el-tag v-for="item in detail.hallNames" :key="item" size="small">{{ item }}</el-tag>
          </div>
        </div>
        <div v-if="detail.ancestralSeats.length" class="mt-5">
          <h4 class="font-serif text-base">郡望</h4>
          <div class="mt-2 flex flex-wrap gap-2">
            <el-tag v-for="item in detail.ancestralSeats" :key="item" size="small">{{
              item
            }}</el-tag>
          </div>
        </div>
        <div v-if="detail.generationPoems.length" class="mt-5">
          <h4 class="font-serif text-base">字辈</h4>
          <div class="mt-2 flex flex-wrap gap-2">
            <el-tag v-for="item in detail.generationPoems" :key="item" size="small">{{
              item
            }}</el-tag>
          </div>
        </div>

        <h4 class="mt-6 font-serif text-base">近期操作审计</h4>
        <ul class="mt-2 space-y-2 text-sm">
          <li
            v-for="log in detail.auditLogs"
            :key="log.id"
            class="rounded-lg border border-line px-3 py-2"
          >
            <p class="font-medium">{{ log.action }}</p>
            <p class="mt-0.5 text-xs text-ink-faint">
              {{ log.actorName ?? '系统' }} · {{ log.result }} ·
              {{ log.createdAt.slice(0, 16).replace('T', ' ') }}
            </p>
          </li>
          <li v-if="!detail.auditLogs.length" class="text-ink-faint">暂无审计记录</li>
        </ul>
      </template>
    </el-drawer>
  </div>
</template>
