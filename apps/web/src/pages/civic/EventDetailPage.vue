<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute, RouterLink } from 'vue-router'
import { ElMessage } from 'element-plus'
import { ApiError, type EventDetail } from '@zqh/shared-types'
import { apiClient } from '@zqh/api-client'
import EmptyState from '../../components/EmptyState.vue'
import PageBreadcrumb from '../../components/PageBreadcrumb.vue'
import { useAuthStore } from '../../stores/auth'

const route = useRoute()
const auth = useAuthStore()
const event = ref<EventDetail | null>(null)
const registerForm = ref({ name: '', phone: '' })
const checkinId = ref('')

async function load(): Promise<void> {
  try {
    event.value = await apiClient.get<EventDetail, EventDetail>(
      `/events/${route.params.id as string}`,
    )
  } catch (error) {
    event.value = null
    ElMessage.error(error instanceof ApiError ? error.message : '加载失败')
  }
}

onMounted(async () => {
  await auth.init()
  await load()
})

async function register(): Promise<void> {
  if (!auth.isLoggedIn) {
    ElMessage.warning('请先登录')
    return
  }
  if (!registerForm.value.name || !registerForm.value.phone) {
    ElMessage.warning('请填写姓名和联系电话')
    return
  }
  try {
    await apiClient.post(`/events/${route.params.id as string}/register`, registerForm.value)
    ElMessage.success('报名已提交，请等待确认')
    registerForm.value = { name: '', phone: '' }
    await load()
  } catch (error) {
    ElMessage.error(error instanceof ApiError ? error.message : '报名失败')
  }
}

async function cancel(): Promise<void> {
  try {
    await apiClient.post(`/events/${route.params.id as string}/cancel`, {})
    ElMessage.success('已取消报名')
    await load()
  } catch (error) {
    ElMessage.error(error instanceof ApiError ? error.message : '取消失败')
  }
}

async function checkin(): Promise<void> {
  try {
    await apiClient.post(
      `/events/${route.params.id as string}/checkin`,
      checkinId.value ? { registrationId: checkinId.value } : {},
    )
    ElMessage.success('签到成功')
    checkinId.value = ''
    await load()
  } catch (error) {
    ElMessage.error(error instanceof ApiError ? error.message : '签到失败')
  }
}
</script>

<template>
  <div class="portal-container py-10">
    <PageBreadcrumb
      :items="[{ label: '宗亲活动', to: '/events' }, { label: event?.title ?? '活动详情' }]"
    />

    <div v-if="!event">
      <EmptyState title="活动不存在" description="该活动可能正在审核中" />
      <div class="mt-6 text-center">
        <RouterLink to="/events" class="portal-btn-primary">返回活动列表</RouterLink>
      </div>
    </div>

    <div v-else class="grid gap-6 lg:grid-cols-3">
      <div class="lg:col-span-2">
        <article class="portal-card">
          <h1 class="font-serif text-3xl font-semibold">{{ event.title }}</h1>
          <p class="mt-3 text-ink-soft">
            {{ event.startAt.slice(0, 16).replace('T', ' ') }} —
            {{ event.endAt.slice(0, 16).replace('T', ' ') }}
          </p>
          <p class="mt-1 text-ink-soft">地点：{{ event.location }}</p>
          <p v-if="event.maxAttendees" class="mt-1 text-xs text-ink-faint">
            人数上限：{{ event.maxAttendees }} 人
          </p>
          <p v-if="event.description" class="mt-4 whitespace-pre-wrap text-ink-soft">
            {{ event.description }}
          </p>
          <p v-if="event.summary" class="mt-4 rounded-lg bg-warm-ivory p-3 text-sm">
            <span class="text-ink-faint">活动总结：</span>{{ event.summary }}
          </p>
          <div v-if="event.photos.length" class="mt-5 flex flex-wrap gap-3">
            <img
              v-for="(url, index) in event.photos"
              :key="index"
              :src="url"
              :alt="`活动照片 ${index + 1}`"
              class="h-32 rounded-lg border border-line object-cover"
            />
          </div>
        </article>
      </div>

      <aside class="space-y-6">
        <div class="portal-card">
          <h2 class="font-serif text-lg">活动报名</h2>
          <p class="mt-1 text-xs text-ink-faint">
            已报名 {{ event.registrationCount }} 人 · 已签到 {{ event.checkinCount }} 人
          </p>

          <div v-if="event.myRegistration" class="mt-4">
            <p class="text-sm">
              您的报名状态：
              <span class="font-medium text-china">{{ event.myRegistration.status }}</span>
            </p>
            <button type="button" class="portal-btn-outline mt-3" @click="cancel">取消报名</button>
          </div>

          <form v-else class="mt-4 space-y-3" @submit.prevent="register">
            <div>
              <label for="reg-name" class="mb-1 block text-sm text-ink-soft">姓名</label>
              <input id="reg-name" v-model="registerForm.name" class="portal-input" />
            </div>
            <div>
              <label for="reg-phone" class="mb-1 block text-sm text-ink-soft"
                >联系电话（哈希存储）</label
              >
              <input id="reg-phone" v-model="registerForm.phone" class="portal-input" />
            </div>
            <button type="submit" class="portal-btn-primary w-full">提交报名</button>
          </form>
        </div>

        <div v-if="event.canManage" class="portal-card">
          <h2 class="font-serif text-lg">发布者管理</h2>
          <p class="mt-1 text-xs text-ink-faint">签到时填写报名 ID，留空则为自己签到</p>
          <input v-model="checkinId" class="portal-input mt-3" placeholder="报名 ID（选填）" />
          <button type="button" class="portal-btn-outline mt-3 w-full" @click="checkin">
            签到
          </button>
          <p class="mt-3 text-xs text-ink-faint">报名名单与照片上传请在管理后台操作</p>
        </div>

        <RouterLink to="/events" class="portal-btn-outline block text-center"
          >返回活动列表</RouterLink
        >
      </aside>
    </div>
  </div>
</template>
