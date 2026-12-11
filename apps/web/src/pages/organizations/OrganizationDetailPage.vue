<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { useRoute, RouterLink } from 'vue-router'
import { ElMessage } from 'element-plus'
import { ApiError, type OrganizationDetail } from '@zqh/shared-types'
import { apiClient } from '@zqh/api-client'
import EmptyState from '../../components/EmptyState.vue'
import PageBreadcrumb from '../../components/PageBreadcrumb.vue'
import SectionHeader from '../../components/SectionHeader.vue'
import { useAuthStore } from '../../stores/auth'

const route = useRoute()
const auth = useAuthStore()
const org = ref<OrganizationDetail | null>(null)
const loading = ref(false)
const announcementForm = ref({ title: '', content: '' })
const showAnnouncement = ref(false)

const TYPE_LABELS: Record<string, string> = {
  NATIONAL: '全国总会',
  PROVINCIAL: '省级组织',
  CITY: '市级组织',
  COUNTY: '县级组织',
  BRANCH: '家族支系',
}

async function load(): Promise<void> {
  loading.value = true
  try {
    org.value = await apiClient.get<OrganizationDetail, OrganizationDetail>(
      `/organizations/${route.params.id as string}`,
    )
  } catch (error) {
    org.value = null
    ElMessage.error(error instanceof ApiError ? error.message : '加载组织失败')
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

async function join(): Promise<void> {
  if (!auth.isLoggedIn) {
    ElMessage.warning('请先登录')
    return
  }
  try {
    await apiClient.post(`/organizations/${route.params.id as string}/join`, {})
    ElMessage.success('已提交加入申请，请等待审核')
  } catch (error) {
    ElMessage.error(error instanceof ApiError ? error.message : '申请失败')
  }
}

async function publishAnnouncement(): Promise<void> {
  if (!announcementForm.value.title || !announcementForm.value.content) {
    ElMessage.warning('请填写标题和内容')
    return
  }
  try {
    await apiClient.post(
      `/organizations/${route.params.id as string}/announcements`,
      announcementForm.value,
    )
    ElMessage.success('公告已发布')
    showAnnouncement.value = false
    announcementForm.value = { title: '', content: '' }
    await load()
  } catch (error) {
    ElMessage.error(error instanceof ApiError ? error.message : '发布失败')
  }
}
</script>

<template>
  <div class="portal-container py-10">
    <PageBreadcrumb
      :items="[{ label: '宗亲组织', to: '/organizations' }, { label: org?.name ?? '组织门户' }]"
    />

    <div v-if="loading" class="portal-card p-10 text-center text-ink-soft">加载中…</div>
    <EmptyState v-else-if="!org" title="组织不存在或未公开" description="该组织可能正在审核中" />

    <div v-else>
      <div class="portal-card">
        <div class="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div class="flex items-center gap-3">
              <h1 class="font-serif text-3xl font-semibold">{{ org.name }}</h1>
              <span class="portal-badge bg-china-light text-xs text-china">{{
                TYPE_LABELS[org.orgType] ?? org.orgType
              }}</span>
            </div>
            <p class="mt-2 text-sm text-ink-faint">
              {{ [org.province, org.city, org.county].filter(Boolean).join(' / ') || '全国' }}
              <span v-if="org.leaderName"> · 负责人 {{ org.leaderName }}</span>
            </p>
          </div>
          <div class="flex flex-wrap gap-2">
            <button v-if="!org.isMember" class="portal-btn-primary" @click="join">申请加入</button>
            <span v-else class="portal-badge bg-success/10 text-success">已加入</span>
            <button
              v-if="org.canManage"
              class="portal-btn-outline"
              @click="showAnnouncement = true"
            >
              发布公告
            </button>
          </div>
        </div>
        <p v-if="org.introduction" class="mt-4 whitespace-pre-wrap text-ink-soft">
          {{ org.introduction }}
        </p>
        <div class="mt-4 flex gap-6 text-sm text-ink-faint">
          <span>{{ org.memberCount }} 名成员</span>
          <span>{{ org.childCount }} 个下级组织</span>
        </div>
      </div>

      <el-dialog v-model="showAnnouncement" title="发布组织公告" width="min(520px, 92vw)">
        <form class="space-y-4" @submit.prevent="publishAnnouncement">
          <div>
            <label for="ann-title" class="mb-1 block text-sm text-ink-soft">标题</label>
            <input id="ann-title" v-model="announcementForm.title" class="portal-input" />
          </div>
          <div>
            <label for="ann-content" class="mb-1 block text-sm text-ink-soft">内容</label>
            <textarea
              id="ann-content"
              v-model="announcementForm.content"
              rows="5"
              class="portal-input"
            ></textarea>
          </div>
          <div class="flex justify-end gap-3">
            <button type="button" class="portal-btn-outline" @click="showAnnouncement = false">
              取消
            </button>
            <button type="submit" class="portal-btn-primary">发布</button>
          </div>
        </form>
      </el-dialog>

      <div class="mt-6 grid gap-6 lg:grid-cols-3">
        <div class="lg:col-span-2">
          <section class="portal-card">
            <SectionHeader title="组织公告" />
            <div v-if="org.announcements.length" class="mt-4 space-y-4">
              <div
                v-for="item in org.announcements"
                :key="item.id"
                class="border-b border-line pb-4 last:border-0"
              >
                <p class="font-medium">{{ item.title }}</p>
                <p class="mt-1 text-sm text-ink-soft">{{ item.content }}</p>
                <p v-if="item.publishedAt" class="mt-1 text-xs text-ink-faint">
                  {{ item.publishedAt.slice(0, 10) }}
                </p>
              </div>
            </div>
            <p v-else class="mt-4 text-sm text-ink-faint">暂无公告</p>
          </section>
        </div>

        <aside class="space-y-6">
          <div class="portal-card">
            <h2 class="font-serif text-lg">下级组织</h2>
            <div v-if="org.children.length" class="mt-3 space-y-2">
              <RouterLink
                v-for="child in org.children"
                :key="child.id"
                :to="`/organizations/${child.id}`"
                class="block text-sm text-ink-soft hover:text-china"
              >
                · {{ child.name }}
              </RouterLink>
            </div>
            <p v-else class="mt-3 text-sm text-ink-faint">暂无下级组织</p>
          </div>

          <div class="portal-card">
            <h2 class="font-serif text-lg">组织信息</h2>
            <div class="mt-3 space-y-2 text-sm text-ink-soft">
              <p>类型：{{ TYPE_LABELS[org.orgType] ?? org.orgType }}</p>
              <p>负责人：{{ org.leaderName || '待补充' }}</p>
              <p>成员：{{ org.memberCount }} 人</p>
            </div>
          </div>

          <RouterLink to="/organizations" class="portal-btn-outline block text-center"
            >返回组织列表</RouterLink
          >
        </aside>
      </div>
    </div>
  </div>
</template>
