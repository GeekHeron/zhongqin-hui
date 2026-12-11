<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import {
  ApiError,
  type AdminEnterpriseDetail,
  type AdminEnterpriseView,
  type AdminUserView,
  type CreateAdminEnterpriseRequest,
  type PagedResult,
  type UpdateAdminEnterpriseRequest,
} from '@zqh/shared-types'
import { apiClient } from '@zqh/api-client'
import PageHeader from '../components/PageHeader.vue'
import PaginationBar from '../components/PaginationBar.vue'
import StatusTag from '../components/StatusTag.vue'

interface EnterpriseQuery {
  page: number
  pageSize: number
  keyword?: string
  categoryId?: string
  status?: string
  province?: string
  city?: string
}

const query = reactive<EnterpriseQuery>({ page: 1, pageSize: 20 })
const items = ref<AdminEnterpriseView[]>([])
const total = ref(0)
const loading = ref(false)
const categories = ref<Array<{ id: string; name: string }>>([])
const owners = ref<AdminUserView[]>([])

const formVisible = ref(false)
const formSaving = ref(false)
const formRef = ref<FormInstance>()
const editingId = ref<string | null>(null)
const form = reactive({
  name: '',
  categoryId: '',
  industry: '',
  province: '',
  city: '',
  introduction: '',
  contactName: '',
  contactPhone: '',
  website: '',
  ownerUserId: '',
  status: 'ACTIVE',
})

const detailVisible = ref(false)
const detail = ref<AdminEnterpriseDetail | null>(null)

const STATUS_OPTIONS = [
  { value: 'ACTIVE', label: '启用' },
  { value: 'PENDING', label: '待审核' },
  { value: 'HIDDEN', label: '隐藏' },
] as const

const formRules: FormRules = {
  name: [{ required: true, message: '请输入企业名称', trigger: 'blur' }],
  categoryId: [{ required: true, message: '请选择企业分类', trigger: 'change' }],
  ownerUserId: [{ required: true, message: '请选择负责人', trigger: 'change' }],
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError || error instanceof Error ? error.message : fallback
}

function formatTime(value: string | null | undefined): string {
  return value ? value.slice(0, 16).replace('T', ' ') : '—'
}

async function loadEnterprises(): Promise<void> {
  loading.value = true
  try {
    const params = new URLSearchParams({
      page: String(query.page),
      pageSize: String(query.pageSize),
    })
    if (query.keyword) params.set('keyword', query.keyword)
    if (query.categoryId) params.set('categoryId', query.categoryId)
    if (query.status) params.set('status', query.status)
    if (query.province) params.set('province', query.province)
    if (query.city) params.set('city', query.city)

    const result = await apiClient.get<
      PagedResult<AdminEnterpriseView>,
      PagedResult<AdminEnterpriseView>
    >(`/admin/enterprises?${params.toString()}`)
    items.value = result.items
    total.value = result.total
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载企业列表失败'))
  } finally {
    loading.value = false
  }
}

async function loadOptions(): Promise<void> {
  try {
    const [categoryList, userList] = await Promise.all([
      apiClient.get<Array<{ id: string; name: string }>, Array<{ id: string; name: string }>>(
        '/enterprises/categories',
      ),
      apiClient.get<PagedResult<AdminUserView>, PagedResult<AdminUserView>>(
        '/admin/users?page=1&pageSize=100',
      ),
    ])
    categories.value = categoryList
    owners.value = userList.items
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载企业选项失败'))
  }
}

function applyFilters(): void {
  query.page = 1
  void loadEnterprises()
}

function resetForm(): void {
  form.name = ''
  form.categoryId = categories.value[0]?.id ?? ''
  form.industry = ''
  form.province = ''
  form.city = ''
  form.introduction = ''
  form.contactName = ''
  form.contactPhone = ''
  form.website = ''
  form.ownerUserId = ''
  form.status = 'ACTIVE'
}

function openCreate(): void {
  editingId.value = null
  resetForm()
  formVisible.value = true
}

function openEdit(row: AdminEnterpriseView): void {
  editingId.value = row.id
  form.name = row.name
  form.categoryId = row.categoryId
  form.industry = row.industry ?? ''
  form.province = row.province ?? ''
  form.city = row.city ?? ''
  form.introduction = row.introduction ?? ''
  form.contactName = row.contactName ?? ''
  form.contactPhone = ''
  form.website = row.website ?? ''
  form.ownerUserId = row.ownerUserId
  form.status = row.status
  formVisible.value = true
}

async function submitForm(): Promise<void> {
  if (!formRef.value) return
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return

  formSaving.value = true
  try {
    const payload = {
      name: form.name,
      categoryId: form.categoryId,
      industry: form.industry,
      province: form.province,
      city: form.city,
      introduction: form.introduction,
      contactName: form.contactName,
      contactPhone: form.contactPhone,
      website: form.website,
      status: form.status,
    }
    if (editingId.value) {
      await apiClient.put<AdminEnterpriseDetail, AdminEnterpriseDetail>(
        `/admin/enterprises/${editingId.value}`,
        payload as UpdateAdminEnterpriseRequest,
      )
      ElMessage.success('企业已更新')
    } else {
      await apiClient.post<AdminEnterpriseDetail, AdminEnterpriseDetail>('/admin/enterprises', {
        ...payload,
        ownerUserId: form.ownerUserId,
      } as CreateAdminEnterpriseRequest)
      ElMessage.success('企业已创建')
    }
    formVisible.value = false
    await loadEnterprises()
  } catch (error) {
    ElMessage.error(errorMessage(error, '保存企业失败'))
  } finally {
    formSaving.value = false
  }
}

async function openDetail(row: AdminEnterpriseView): Promise<void> {
  try {
    detail.value = await apiClient.get<AdminEnterpriseDetail, AdminEnterpriseDetail>(
      `/admin/enterprises/${row.id}`,
    )
    detailVisible.value = true
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载企业详情失败'))
  }
}

async function deleteEnterprise(row: AdminEnterpriseView): Promise<void> {
  try {
    await ElMessageBox.confirm(
      `确认删除企业「${row.name}」？存在招聘或商务合作项目时不可删除。`,
      '删除确认',
      { confirmButtonText: '确认删除', cancelButtonText: '取消', type: 'warning' },
    )
  } catch {
    ElMessage.info('已取消删除')
    return
  }
  try {
    await apiClient.delete(`/admin/enterprises/${row.id}`)
    ElMessage.success('企业已删除')
    await loadEnterprises()
  } catch (error) {
    ElMessage.error(errorMessage(error, '删除企业失败'))
  }
}

watch(
  () => [query.page, query.pageSize],
  () => void loadEnterprises(),
)

onMounted(() => {
  void Promise.all([loadEnterprises(), loadOptions()])
})
</script>

<template>
  <div>
    <PageHeader
      title="企业管理"
      description="企业资料维护与商业属性标注；联系电话哈希存储，列表按地区数据范围过滤"
    >
      <template #actions>
        <el-button type="primary" @click="openCreate">新建企业</el-button>
      </template>
    </PageHeader>

    <div class="admin-card">
      <div class="mb-4 flex flex-wrap items-end gap-3">
        <div class="w-full sm:w-48">
          <label class="mb-1 block text-xs text-ink-faint" for="enterprise-keyword">关键词</label>
          <el-input
            id="enterprise-keyword"
            v-model="query.keyword"
            placeholder="企业 / 简介 / 联系人"
            clearable
            @keyup.enter="applyFilters"
          />
        </div>
        <div class="w-full sm:w-40">
          <label class="mb-1 block text-xs text-ink-faint" for="enterprise-category">分类</label>
          <el-select
            id="enterprise-category"
            v-model="query.categoryId"
            placeholder="全部分类"
            clearable
            class="w-full"
            @change="applyFilters"
          >
            <el-option
              v-for="category in categories"
              :key="category.id"
              :label="category.name"
              :value="category.id"
            />
          </el-select>
        </div>
        <div class="w-full sm:w-32">
          <label class="mb-1 block text-xs text-ink-faint" for="enterprise-status">状态</label>
          <el-select
            id="enterprise-status"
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
        <div class="w-full sm:w-36">
          <label class="mb-1 block text-xs text-ink-faint" for="enterprise-province">省份</label>
          <el-input
            id="enterprise-province"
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
          <el-table-column prop="name" label="企业名称" min-width="170" />
          <el-table-column label="分类 / 行业" min-width="150">
            <template #default="{ row }: { row: AdminEnterpriseView }">
              {{ row.categoryName ?? '—' }} / {{ row.industry ?? '—' }}
            </template>
          </el-table-column>
          <el-table-column label="地区" min-width="130">
            <template #default="{ row }: { row: AdminEnterpriseView }">
              {{ [row.province, row.city].filter(Boolean).join(' / ') || '—' }}
            </template>
          </el-table-column>
          <el-table-column label="负责人" min-width="120">
            <template #default="{ row }: { row: AdminEnterpriseView }">
              {{ row.contactName ?? row.ownerName ?? '—' }}
            </template>
          </el-table-column>
          <el-table-column label="商业属性" width="100">
            <template #default="{ row }: { row: AdminEnterpriseView }">
              <el-tag v-if="row.isCommercial" type="warning" size="small">商业</el-tag>
              <el-tag v-else type="info" size="small">非商业</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="状态" width="90">
            <template #default="{ row }: { row: AdminEnterpriseView }">
              <StatusTag :status="row.status" />
            </template>
          </el-table-column>
          <el-table-column label="招聘/合作" width="110">
            <template #default="{ row }: { row: AdminEnterpriseView }">
              {{ row.jobCount }} / {{ row.projectCount }}
            </template>
          </el-table-column>
          <el-table-column label="操作" width="190" fixed="right">
            <template #default="{ row }: { row: AdminEnterpriseView }">
              <el-button link type="primary" @click="openDetail(row)">详情</el-button>
              <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
              <el-button link type="danger" @click="deleteEnterprise(row)">删除</el-button>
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
      :title="editingId ? `编辑企业 · ${form.name}` : '新建企业'"
      width="min(720px, 94vw)"
    >
      <el-form ref="formRef" :model="form" :rules="formRules" label-position="top">
        <div class="grid grid-cols-2 gap-4">
          <el-form-item label="企业名称" prop="name">
            <el-input v-model="form.name" />
          </el-form-item>
          <el-form-item label="企业分类" prop="categoryId">
            <el-select v-model="form.categoryId" placeholder="选择分类" class="w-full">
              <el-option
                v-for="category in categories"
                :key="category.id"
                :label="category.name"
                :value="category.id"
              />
            </el-select>
          </el-form-item>
          <el-form-item label="行业">
            <el-input v-model="form.industry" />
          </el-form-item>
          <el-form-item label="负责人" prop="ownerUserId">
            <el-select
              v-model="form.ownerUserId"
              placeholder="选择用户"
              filterable
              :disabled="Boolean(editingId)"
              class="w-full"
            >
              <el-option
                v-for="owner in owners"
                :key="owner.id"
                :label="owner.username"
                :value="owner.id"
              />
            </el-select>
          </el-form-item>
          <el-form-item label="省份">
            <el-input v-model="form.province" />
          </el-form-item>
          <el-form-item label="城市">
            <el-input v-model="form.city" />
          </el-form-item>
          <el-form-item label="联系人">
            <el-input v-model="form.contactName" />
          </el-form-item>
          <el-form-item label="联系电话">
            <el-input v-model="form.contactPhone" placeholder="提交后仅存哈希" />
          </el-form-item>
          <el-form-item label="官网">
            <el-input v-model="form.website" />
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
        <el-alert
          type="warning"
          :closable="false"
          title="所有企业均强制标注为商业主体，避免非商业组织被误认为可合作企业"
          class="mb-4"
        />
        <el-form-item label="企业简介">
          <el-input v-model="form.introduction" type="textarea" :rows="4" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="formSaving" @click="submitForm">保存</el-button>
      </template>
    </el-dialog>

    <el-drawer v-model="detailVisible" title="企业详情" size="min(560px, 94vw)">
      <template v-if="detail">
        <dl class="space-y-3 text-sm">
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">企业</dt>
            <dd>{{ detail.name }}（{{ detail.categoryName ?? '—' }}）</dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">地区</dt>
            <dd>{{ [detail.province, detail.city].filter(Boolean).join(' / ') || '—' }}</dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">负责人 / 联系人</dt>
            <dd>{{ detail.ownerName ?? '—' }} / {{ detail.contactName ?? '—' }}</dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">状态 / 商业</dt>
            <dd>
              <StatusTag :status="detail.status" /> {{ detail.isCommercial ? '商业' : '非商业' }}
            </dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">招聘/合作</dt>
            <dd>{{ detail.jobCount }} / {{ detail.projectCount }}</dd>
          </div>
          <div v-if="detail.introduction" class="border-b border-line pb-2">
            <dt class="mb-1 text-ink-faint">企业简介</dt>
            <dd class="whitespace-pre-wrap">{{ detail.introduction }}</dd>
          </div>
        </dl>

        <h4 class="mt-6 font-serif text-base">近期操作审计</h4>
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
          <li v-if="!detail.auditLogs.length" class="text-ink-faint">暂无审计记录</li>
        </ul>
      </template>
    </el-drawer>
  </div>
</template>
