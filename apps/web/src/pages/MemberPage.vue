<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter, RouterLink } from 'vue-router'
import { ElMessage } from 'element-plus'
import { ApiError } from '@zqh/shared-types'
import type {
  ApplyVerificationRequest,
  PagedResult,
  ProfileView,
  SurnameItem,
  VerificationView,
} from '@zqh/shared-types'
import { apiClient } from '@zqh/api-client'
import StatusTag from '../components/StatusTag.vue'
import { useAuthStore } from '../stores/auth'

const auth = useAuthStore()
const router = useRouter()
const initializing = ref(true)
const activeTab = ref<'profile' | 'verification'>('profile')

const profile = ref<ProfileView | null>(null)
const verification = ref<VerificationView | null>(null)
const surnames = ref<SurnameItem[]>([])
const savingProfile = ref(false)
const applying = ref(false)

const profileForm = reactive({
  realName: '',
  surnameId: '',
  nativePlace: '',
  bio: '',
  birthday: '',
})
const verificationForm = reactive({
  realName: '',
  surnameId: '',
  province: '',
  city: '',
  county: '',
  note: '',
})

const displayName = computed(() => profile.value?.realName || auth.user?.username || '宗亲')

const quickLinks = [
  { label: '宗亲社区', desc: '查看与发布动态', to: '/community', icon: '论' },
  { label: '百家族谱', desc: '寻根问祖', to: '/genealogy', icon: '谱' },
  { label: '宗亲组织', desc: '联络各地宗亲会', to: '/organizations', icon: '会' },
  { label: '宗亲活动', desc: '报名参与活动', to: '/events', icon: '聚' },
]

const plannedItems = [
  { label: '我的动态', icon: '论' },
  { label: '我的评论', icon: '评' },
  { label: '我的收藏', icon: '藏' },
  { label: '我的家族', icon: '谱' },
  { label: '我的组织', icon: '会' },
  { label: '我的活动', icon: '聚' },
  { label: '我的消息', icon: '讯' },
  { label: '账号安全', icon: '安' },
]

function errorText(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback
}

async function loadData(): Promise<void> {
  await auth.init()
  if (!auth.isLoggedIn) return
  const [profileData, verificationData, surnameData] = await Promise.all([
    apiClient.get<ProfileView, ProfileView>('/users/me'),
    apiClient.get<VerificationView | null, VerificationView | null>('/member-verifications/me'),
    apiClient.get<PagedResult<SurnameItem>, PagedResult<SurnameItem>>(
      '/surnames?page=1&pageSize=100',
    ),
  ])
  profile.value = profileData
  verification.value = verificationData
  surnames.value = surnameData.items
  profileForm.realName = profileData.realName ?? ''
  profileForm.surnameId = profileData.surnameId ?? ''
  profileForm.nativePlace = profileData.nativePlace ?? ''
  profileForm.bio = profileData.bio ?? ''
  profileForm.birthday = profileData.birthday ?? ''
  verificationForm.realName = profileData.realName ?? ''
  verificationForm.surnameId = profileData.surnameId ?? ''
}

onMounted(async () => {
  try {
    await loadData()
  } catch {
    // 未登录或接口异常时保持默认状态
  } finally {
    initializing.value = false
  }
})

async function saveProfile(): Promise<void> {
  savingProfile.value = true
  try {
    profile.value = await apiClient.put<ProfileView, ProfileView>('/users/me/profile', {
      realName: profileForm.realName || undefined,
      surnameId: profileForm.surnameId || undefined,
      nativePlace: profileForm.nativePlace || undefined,
      bio: profileForm.bio || undefined,
      birthday: profileForm.birthday || undefined,
    })
    ElMessage.success('资料已保存')
  } catch (error) {
    ElMessage.error(errorText(error, '保存失败，请重试'))
  } finally {
    savingProfile.value = false
  }
}

async function applyVerification(): Promise<void> {
  if (!verificationForm.realName.trim() || !verificationForm.surnameId) {
    ElMessage.warning('请填写真实姓名并选择姓氏')
    return
  }
  applying.value = true
  try {
    const payload: ApplyVerificationRequest = {
      realName: verificationForm.realName.trim(),
      surnameId: verificationForm.surnameId,
      ...(verificationForm.province ? { province: verificationForm.province } : {}),
      ...(verificationForm.city ? { city: verificationForm.city } : {}),
      ...(verificationForm.county ? { county: verificationForm.county } : {}),
      ...(verificationForm.note ? { note: verificationForm.note } : {}),
    }
    verification.value = await apiClient.post<VerificationView, VerificationView>(
      '/member-verifications',
      payload,
    )
    ElMessage.success('认证申请已提交，请等待审核')
  } catch (error) {
    ElMessage.error(errorText(error, '提交失败，请重试'))
  } finally {
    applying.value = false
  }
}

async function handleLogout(): Promise<void> {
  await auth.logout()
  ElMessage.success('已退出登录')
  await router.push('/')
}
</script>

<template>
  <div class="portal-container py-10 sm:py-12">
    <div v-if="initializing" class="portal-card mx-auto max-w-xl p-10 text-center text-ink-soft">
      <span
        class="mx-auto mb-4 block h-8 w-8 animate-spin rounded-full border-2 border-line border-t-china"
        aria-hidden="true"
      />
      正在加载登录状态…
    </div>

    <div v-else-if="!auth.isLoggedIn" class="portal-card mx-auto max-w-lg p-8 text-center sm:p-10">
      <span class="portal-seal mx-auto h-14 w-14 text-xl" aria-hidden="true">宗</span>
      <p class="mt-5 font-serif text-xl font-semibold">请先登录</p>
      <p class="mt-2 text-sm text-ink-soft">登录后可查看个人资料、宗亲认证与更多专属服务</p>
      <div class="mt-7 flex flex-wrap justify-center gap-3">
        <RouterLink to="/login" class="portal-btn-primary">登录</RouterLink>
        <RouterLink to="/register" class="portal-btn-outline">注册</RouterLink>
      </div>
    </div>

    <div v-else class="space-y-6">
      <!-- 账户概览 -->
      <section class="overflow-hidden rounded-panel border border-line bg-white shadow-card">
        <div
          class="h-1 bg-gradient-to-r from-china via-champagne to-transparent"
          aria-hidden="true"
        />
        <div class="flex flex-wrap items-center justify-between gap-5 p-6 sm:p-7">
          <div class="flex min-w-0 items-center gap-4">
            <span class="portal-seal h-16 w-16 shrink-0 !text-2xl" aria-hidden="true">
              {{ displayName.slice(0, 1) }}
            </span>
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-2">
                <h1 class="font-serif text-xl font-semibold sm:text-2xl">{{ displayName }}</h1>
                <StatusTag v-if="verification" :status="verification.reviewStatus" />
              </div>
              <p class="mt-1 text-sm text-ink-faint">
                @{{ auth.user?.username }} · {{ auth.user?.roles?.join('、') || '注册用户' }}
              </p>
            </div>
          </div>
          <button class="portal-btn-outline" @click="handleLogout">退出登录</button>
        </div>
      </section>

      <!-- 快捷服务 -->
      <section>
        <div class="mb-3 flex items-center justify-between">
          <h2 class="font-serif text-base font-semibold">常用服务</h2>
          <span class="text-xs text-ink-faint">快速前往核心栏目</span>
        </div>
        <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <RouterLink
            v-for="item in quickLinks"
            :key="item.to"
            :to="item.to"
            class="portal-card portal-card-hover group flex items-center gap-3"
          >
            <span
              class="portal-seal h-9 w-9 shrink-0 !rounded-lg !bg-warm-ivory !text-champagne-dark"
              aria-hidden="true"
              >{{ item.icon }}</span
            >
            <span class="min-w-0">
              <span class="block text-sm font-medium">{{ item.label }}</span>
              <span class="block truncate text-xs text-ink-faint">{{ item.desc }}</span>
            </span>
          </RouterLink>
        </div>
      </section>

      <!-- 资料与认证 -->
      <section class="overflow-hidden rounded-panel border border-line bg-white shadow-card">
        <div
          class="flex gap-1 border-b border-line px-4 pt-3 sm:px-6"
          role="tablist"
          aria-label="用户中心功能"
        >
          <button
            role="tab"
            :aria-selected="activeTab === 'profile'"
            class="relative min-h-11 px-4 text-sm font-medium transition-colors"
            :class="activeTab === 'profile' ? 'text-china' : 'text-ink-soft hover:text-ink'"
            @click="activeTab = 'profile'"
          >
            个人资料
            <span
              v-if="activeTab === 'profile'"
              class="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-china"
            />
          </button>
          <button
            role="tab"
            :aria-selected="activeTab === 'verification'"
            class="relative min-h-11 px-4 text-sm font-medium transition-colors"
            :class="activeTab === 'verification' ? 'text-china' : 'text-ink-soft hover:text-ink'"
            @click="activeTab = 'verification'"
          >
            宗亲认证
            <span
              v-if="activeTab === 'verification'"
              class="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-china"
            />
          </button>
        </div>

        <div v-if="activeTab === 'profile'" class="p-6 sm:p-7" role="tabpanel">
          <div class="mb-6 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 class="font-serif text-lg font-semibold">编辑个人资料</h2>
              <p class="mt-1 text-xs text-ink-faint">真实姓名加密存储，展示时自动脱敏</p>
            </div>
            <span class="text-xs text-ink-faint">带 * 为选填项，可稍后补充</span>
          </div>
          <form class="grid gap-5 sm:grid-cols-2" @submit.prevent="saveProfile">
            <div>
              <label for="pf-realname" class="mb-1.5 block text-sm font-medium text-ink-soft"
                >真实姓名</label
              >
              <input
                id="pf-realname"
                v-model="profileForm.realName"
                class="portal-input"
                placeholder="选填"
              />
            </div>
            <div>
              <label for="pf-surname" class="mb-1.5 block text-sm font-medium text-ink-soft"
                >姓氏</label
              >
              <select id="pf-surname" v-model="profileForm.surnameId" class="portal-input">
                <option value="">请选择</option>
                <option v-for="s in surnames" :key="s.id" :value="s.id">{{ s.name }}</option>
              </select>
            </div>
            <div>
              <label for="pf-native" class="mb-1.5 block text-sm font-medium text-ink-soft"
                >祖籍</label
              >
              <input
                id="pf-native"
                v-model="profileForm.nativePlace"
                class="portal-input"
                placeholder="如：河南洛阳"
              />
            </div>
            <div>
              <label for="pf-birthday" class="mb-1.5 block text-sm font-medium text-ink-soft"
                >生日</label
              >
              <input
                id="pf-birthday"
                v-model="profileForm.birthday"
                type="date"
                class="portal-input"
              />
            </div>
            <div class="sm:col-span-2">
              <label for="pf-bio" class="mb-1.5 block text-sm font-medium text-ink-soft"
                >个人简介</label
              >
              <textarea
                id="pf-bio"
                v-model="profileForm.bio"
                rows="4"
                class="portal-input"
                placeholder="介绍一下自己"
              ></textarea>
            </div>
            <div
              class="flex flex-wrap items-center gap-3 border-t border-line-soft pt-4 sm:col-span-2"
            >
              <button type="submit" class="portal-btn-primary" :disabled="savingProfile">
                {{ savingProfile ? '保存中…' : '保存资料' }}
              </button>
              <span class="text-xs text-ink-faint">保存后立即生效</span>
            </div>
          </form>
        </div>

        <div v-else class="space-y-4 p-6 sm:p-7" role="tabpanel">
          <div v-if="verification" class="rounded-card border border-line bg-warm-white p-5">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <h2 class="font-serif text-lg font-semibold">我的认证状态</h2>
              <StatusTag :status="verification.reviewStatus" />
            </div>
            <div class="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <p class="text-xs text-ink-faint">真实姓名</p>
                <p class="mt-1 text-sm font-medium">{{ verification.realName }}</p>
              </div>
              <div>
                <p class="text-xs text-ink-faint">姓氏</p>
                <p class="mt-1 text-sm font-medium">{{ verification.surnameName || '—' }}</p>
              </div>
              <div>
                <p class="text-xs text-ink-faint">地区</p>
                <p class="mt-1 text-sm font-medium">{{ verification.region || '—' }}</p>
              </div>
              <div>
                <p class="text-xs text-ink-faint">提交时间</p>
                <p class="mt-1 text-sm font-medium">
                  {{ verification.createdAt?.slice(0, 10) || '—' }}
                </p>
              </div>
            </div>
            <p
              v-if="verification.reviewNote"
              class="mt-4 rounded-lg bg-warning/5 px-3 py-2 text-sm text-ink-soft"
            >
              审核备注：{{ verification.reviewNote }}
            </p>
          </div>

          <div
            v-if="!verification || verification.reviewStatus === 'REJECTED'"
            class="rounded-card border border-line p-5"
          >
            <h2 class="font-serif text-lg font-semibold">申请宗亲认证</h2>
            <p class="mt-1 text-xs text-ink-faint">
              认证通过后将成为认证宗亲，申请信息仅在审核范围内可见
            </p>
            <form class="mt-6 grid gap-5 sm:grid-cols-2" @submit.prevent="applyVerification">
              <div>
                <label for="vf-realname" class="mb-1.5 block text-sm font-medium text-ink-soft"
                  >真实姓名</label
                >
                <input id="vf-realname" v-model="verificationForm.realName" class="portal-input" />
              </div>
              <div>
                <label for="vf-surname" class="mb-1.5 block text-sm font-medium text-ink-soft"
                  >姓氏</label
                >
                <select id="vf-surname" v-model="verificationForm.surnameId" class="portal-input">
                  <option value="">请选择</option>
                  <option v-for="s in surnames" :key="s.id" :value="s.id">{{ s.name }}</option>
                </select>
              </div>
              <div>
                <label for="vf-province" class="mb-1.5 block text-sm font-medium text-ink-soft"
                  >省</label
                >
                <input id="vf-province" v-model="verificationForm.province" class="portal-input" />
              </div>
              <div>
                <label for="vf-city" class="mb-1.5 block text-sm font-medium text-ink-soft"
                  >市</label
                >
                <input id="vf-city" v-model="verificationForm.city" class="portal-input" />
              </div>
              <div>
                <label for="vf-county" class="mb-1.5 block text-sm font-medium text-ink-soft"
                  >县/区</label
                >
                <input id="vf-county" v-model="verificationForm.county" class="portal-input" />
              </div>
              <div>
                <label for="vf-note" class="mb-1.5 block text-sm font-medium text-ink-soft"
                  >证明材料说明</label
                >
                <input
                  id="vf-note"
                  v-model="verificationForm.note"
                  class="portal-input"
                  placeholder="选填"
                />
              </div>
              <div
                class="flex flex-wrap items-center gap-3 border-t border-line-soft pt-4 sm:col-span-2"
              >
                <button type="submit" class="portal-btn-primary" :disabled="applying">
                  {{ applying ? '提交中…' : '提交认证申请' }}
                </button>
                <span class="text-xs text-ink-faint">请确认信息真实准确</span>
              </div>
            </form>
          </div>
          <p v-else class="rounded-card bg-warm-ivory px-4 py-3 text-xs text-ink-soft">
            认证处理中，如需修改申请信息请联系平台运营方。
          </p>
        </div>
      </section>

      <!-- 规划中服务 -->
      <section>
        <h2 class="mb-3 font-serif text-base font-semibold">更多个人服务</h2>
        <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div
            v-for="item in plannedItems"
            :key="item.label"
            class="portal-card flex items-center gap-3 opacity-90"
          >
            <span
              class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-warm-ivory font-serif text-sm text-champagne-dark"
              aria-hidden="true"
              >{{ item.icon }}</span
            >
            <span class="min-w-0 flex-1">
              <span class="block truncate text-sm font-medium">{{ item.label }}</span>
              <span class="text-[11px] text-ink-faint">规划中</span>
            </span>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>
