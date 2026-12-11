<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { useRoute, RouterLink } from 'vue-router'
import { ElMessage } from 'element-plus'
import { ApiError, type EnterpriseDetail } from '@zqh/shared-types'
import { apiClient } from '@zqh/api-client'
import EmptyState from '../../components/EmptyState.vue'
import PageBreadcrumb from '../../components/PageBreadcrumb.vue'
import SectionHeader from '../../components/SectionHeader.vue'
import { useAuthStore } from '../../stores/auth'

const route = useRoute()
const auth = useAuthStore()
const enterprise = ref<EnterpriseDetail | null>(null)
const loading = ref(false)
const showJob = ref(false)
const showProject = ref(false)
const jobForm = ref({ title: '', jobType: 'FULL_TIME', location: '', requirement: '' })
const projectForm = ref({
  title: '',
  projectType: 'COOPERATION',
  region: '',
  budget: '',
  description: '',
})

async function load(): Promise<void> {
  loading.value = true
  try {
    enterprise.value = await apiClient.get<EnterpriseDetail, EnterpriseDetail>(
      `/enterprises/${route.params.id as string}`,
    )
  } catch (error) {
    enterprise.value = null
    ElMessage.error(error instanceof ApiError ? error.message : '加载企业失败')
  } finally {
    loading.value = false
  }
}

onMounted(async () => {
  await auth.init()
  await load()
})
watch(
  () => route.params.id,
  () => void load(),
)

async function publishJob(): Promise<void> {
  if (!jobForm.value.title) {
    ElMessage.warning('请填写职位名称')
    return
  }
  try {
    await apiClient.post(`/enterprises/${route.params.id as string}/jobs`, jobForm.value)
    ElMessage.success('招聘信息已提交审核')
    showJob.value = false
    jobForm.value = { title: '', jobType: 'FULL_TIME', location: '', requirement: '' }
  } catch (error) {
    ElMessage.error(error instanceof ApiError ? error.message : '发布失败')
  }
}

async function publishProject(): Promise<void> {
  if (!projectForm.value.title) {
    ElMessage.warning('请填写项目名称')
    return
  }
  try {
    await apiClient.post(`/enterprises/${route.params.id as string}/projects`, projectForm.value)
    ElMessage.success('合作项目已提交审核')
    showProject.value = false
    projectForm.value = {
      title: '',
      projectType: 'COOPERATION',
      region: '',
      budget: '',
      description: '',
    }
  } catch (error) {
    ElMessage.error(error instanceof ApiError ? error.message : '发布失败')
  }
}
</script>

<template>
  <div class="portal-container py-10">
    <PageBreadcrumb
      :items="[
        { label: '宗亲企业', to: '/enterprises' },
        { label: enterprise?.name ?? '企业详情' },
      ]"
    />

    <div v-if="loading" class="portal-card p-10 text-center text-ink-soft">加载中…</div>
    <EmptyState
      v-else-if="!enterprise"
      title="企业不存在或未公开"
      description="该企业可能正在审核中"
    />

    <div v-else>
      <div class="portal-card">
        <div class="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div class="flex flex-wrap items-center gap-3">
              <h1 class="font-serif text-3xl font-semibold">{{ enterprise.name }}</h1>
              <span class="portal-badge bg-warning/10 text-xs text-warning">
                {{ enterprise.isCommercial ? '商业推广' : '非商业信息' }}
              </span>
            </div>
            <p class="mt-2 text-sm text-ink-faint">
              <span v-if="enterprise.categoryName">{{ enterprise.categoryName }} · </span>
              {{ [enterprise.province, enterprise.city].filter(Boolean).join(' / ') || '全国' }}
            </p>
          </div>
          <div v-if="enterprise.canManage" class="flex flex-wrap gap-2">
            <button class="portal-btn-outline" @click="showJob = true">发布招聘</button>
            <button class="portal-btn-outline" @click="showProject = true">发布合作</button>
          </div>
        </div>
        <p v-if="enterprise.introduction" class="mt-4 whitespace-pre-wrap text-ink-soft">
          {{ enterprise.introduction }}
        </p>
        <p v-if="enterprise.website" class="mt-3 text-sm text-info">{{ enterprise.website }}</p>
      </div>

      <el-dialog v-model="showJob" title="发布招聘信息" width="min(520px, 92vw)">
        <form class="space-y-4" @submit.prevent="publishJob">
          <div>
            <label for="job-title" class="mb-1 block text-sm text-ink-soft">职位名称</label>
            <input id="job-title" v-model="jobForm.title" class="portal-input" />
          </div>
          <div>
            <label for="job-type" class="mb-1 block text-sm text-ink-soft">职位类型</label>
            <select id="job-type" v-model="jobForm.jobType" class="portal-input">
              <option value="FULL_TIME">全职</option>
              <option value="PART_TIME">兼职</option>
              <option value="INTERN">实习</option>
              <option value="OTHER">其他</option>
            </select>
          </div>
          <div>
            <label for="job-location" class="mb-1 block text-sm text-ink-soft">工作地点</label>
            <input id="job-location" v-model="jobForm.location" class="portal-input" />
          </div>
          <div>
            <label for="job-req" class="mb-1 block text-sm text-ink-soft">职位要求</label>
            <textarea
              id="job-req"
              v-model="jobForm.requirement"
              rows="3"
              class="portal-input"
            ></textarea>
          </div>
          <div class="flex justify-end gap-3">
            <button type="button" class="portal-btn-outline" @click="showJob = false">取消</button>
            <button type="submit" class="portal-btn-primary">提交</button>
          </div>
        </form>
      </el-dialog>

      <el-dialog v-model="showProject" title="发布商务合作" width="min(520px, 92vw)">
        <form class="space-y-4" @submit.prevent="publishProject">
          <div>
            <label for="proj-title" class="mb-1 block text-sm text-ink-soft">项目名称</label>
            <input id="proj-title" v-model="projectForm.title" class="portal-input" />
          </div>
          <div>
            <label for="proj-type" class="mb-1 block text-sm text-ink-soft">合作类型</label>
            <select id="proj-type" v-model="projectForm.projectType" class="portal-input">
              <option value="COOPERATION">商务合作</option>
              <option value="INVESTMENT">投资合作</option>
              <option value="SUPPLY">供需对接</option>
              <option value="OTHER">其他</option>
            </select>
          </div>
          <div class="grid grid-cols-2 gap-2">
            <input v-model="projectForm.region" class="portal-input" placeholder="地区" />
            <input v-model="projectForm.budget" class="portal-input" placeholder="预算（选填）" />
          </div>
          <div>
            <label for="proj-desc" class="mb-1 block text-sm text-ink-soft">项目说明</label>
            <textarea
              id="proj-desc"
              v-model="projectForm.description"
              rows="3"
              class="portal-input"
            ></textarea>
          </div>
          <p class="text-xs text-ink-faint">商务合作项目将自动标注为商业信息</p>
          <div class="flex justify-end gap-3">
            <button type="button" class="portal-btn-outline" @click="showProject = false">
              取消
            </button>
            <button type="submit" class="portal-btn-primary">提交</button>
          </div>
        </form>
      </el-dialog>

      <div class="mt-6 grid gap-6 lg:grid-cols-2">
        <section class="portal-card">
          <SectionHeader title="招聘信息" description="以下信息由企业发布，需经平台审核" />
          <div v-if="enterprise.jobs.length" class="mt-4 space-y-3">
            <div
              v-for="job in enterprise.jobs"
              :key="job.id"
              class="border-b border-line pb-3 last:border-0"
            >
              <p class="font-medium">{{ job.title }}</p>
              <p class="mt-1 text-xs text-ink-faint">
                {{ job.location || '地点不限' }}
                <span v-if="job.salaryMin || job.salaryMax">
                  · ¥{{ job.salaryMin ?? 0 }}–{{ job.salaryMax ?? '面议' }}
                </span>
              </p>
            </div>
          </div>
          <p v-else class="mt-4 text-sm text-ink-faint">暂无招聘信息</p>
        </section>

        <section class="portal-card">
          <SectionHeader title="商务合作" description="商业合作项目，请自行核实" />
          <div v-if="enterprise.projects.length" class="mt-4 space-y-3">
            <div
              v-for="project in enterprise.projects"
              :key="project.id"
              class="border-b border-line pb-3 last:border-0"
            >
              <p class="font-medium">{{ project.title }}</p>
              <p class="mt-1 text-xs text-ink-faint">
                {{ project.region || '全国' }}
                <span v-if="project.budget"> · 预算 {{ project.budget }}</span>
              </p>
            </div>
          </div>
          <p v-else class="mt-4 text-sm text-ink-faint">暂无合作项目</p>
        </section>
      </div>

      <RouterLink to="/enterprises" class="portal-btn-outline mt-6 inline-block"
        >返回企业列表</RouterLink
      >
    </div>
  </div>
</template>
