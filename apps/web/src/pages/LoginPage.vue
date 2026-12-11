<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter, RouterLink } from 'vue-router'
import { ElMessage } from 'element-plus'
import { ApiError } from '@zqh/shared-types'
import { useAuthStore } from '../stores/auth'

const auth = useAuthStore()
const router = useRouter()
const route = useRoute()
const account = ref('')
const password = ref('')
const loading = ref(false)

async function submit(): Promise<void> {
  if (!account.value.trim() || !password.value) {
    ElMessage.warning('请填写账号和密码')
    return
  }
  loading.value = true
  try {
    await auth.login({ account: account.value.trim(), password: password.value })
    ElMessage.success('登录成功')
    const redirect = (route.query.redirect as string) || '/member'
    await router.push(redirect)
  } catch (error) {
    const message = error instanceof ApiError ? error.message : '登录失败，请重试'
    ElMessage.error(message)
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="hero-paper flex min-h-[70vh] items-center justify-center px-4 py-12">
    <div
      class="grid w-full max-w-4xl overflow-hidden rounded-panel border border-line bg-white shadow-soft lg:grid-cols-2"
    >
      <div class="hidden flex-col justify-between bg-china p-10 text-warm-ivory lg:flex">
        <div>
          <span
            class="flex h-12 w-12 items-center justify-center rounded-seal border border-white/30 font-serif text-2xl"
            >宗</span
          >
          <p class="mt-10 font-serif text-3xl leading-snug">天下宗亲<br />一家亲</p>
          <p class="mt-4 text-sm leading-relaxed text-white/70">
            以姓氏为脉络，连接散居各地的宗亲；以文化为根基，延续家族的记忆。
          </p>
        </div>
        <div class="flex items-center gap-2 text-[11px] tracking-[0.22em] text-white/50">
          <span class="h-px w-8 bg-champagne" /> ZHONGQIN HUI
        </div>
      </div>
      <div class="p-7 sm:p-10">
        <div class="flex items-center gap-3">
          <span
            class="portal-seal h-9 w-9 !bg-warm-ivory !text-champagne-dark lg:hidden"
            aria-hidden="true"
            >宗</span
          >
          <div>
            <h1 class="font-serif text-2xl font-semibold">登录中华宗亲汇</h1>
            <p class="mt-1 text-sm text-ink-faint">欢迎回来，继续寻根问祖之旅</p>
          </div>
        </div>

        <form class="mt-8 space-y-5" @submit.prevent="submit">
          <div>
            <label for="account" class="mb-1.5 block text-sm font-medium text-ink-soft"
              >登录名或邮箱</label
            >
            <input
              id="account"
              v-model="account"
              type="text"
              autocomplete="username"
              class="portal-input"
              placeholder="请输入登录名或邮箱"
            />
          </div>
          <div>
            <label for="password" class="mb-1.5 block text-sm font-medium text-ink-soft"
              >密码</label
            >
            <input
              id="password"
              v-model="password"
              type="password"
              autocomplete="current-password"
              class="portal-input"
              placeholder="请输入密码"
            />
          </div>
          <button type="submit" class="portal-btn-primary w-full" :disabled="loading">
            {{ loading ? '登录中…' : '登录' }}
          </button>
        </form>

        <div
          class="mt-7 flex items-center justify-center gap-2 border-t border-line pt-5 text-sm text-ink-soft"
        >
          还没有账号？
          <RouterLink to="/register" class="font-medium text-china hover:underline"
            >立即注册</RouterLink
          >
        </div>
      </div>
    </div>
  </div>
</template>
