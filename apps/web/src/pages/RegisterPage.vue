<script setup lang="ts">
import { ref } from 'vue'
import { useRouter, RouterLink } from 'vue-router'
import { ElMessage } from 'element-plus'
import { ApiError } from '@zqh/shared-types'
import { useAuthStore } from '../stores/auth'

const auth = useAuthStore()
const router = useRouter()
const form = ref({ username: '', email: '', password: '', confirm: '' })
const loading = ref(false)

async function submit(): Promise<void> {
  if (form.value.username.trim().length < 3) {
    ElMessage.warning('登录名至少 3 个字符')
    return
  }
  if (form.value.password.length < 12) {
    ElMessage.warning('密码至少 12 位')
    return
  }
  if (form.value.password !== form.value.confirm) {
    ElMessage.warning('两次输入的密码不一致')
    return
  }
  loading.value = true
  try {
    await auth.register({
      username: form.value.username.trim(),
      password: form.value.password,
      ...(form.value.email ? { email: form.value.email.trim() } : {}),
    })
    ElMessage.success('注册成功，已自动登录')
    await router.push('/member')
  } catch (error) {
    const message = error instanceof ApiError ? error.message : '注册失败，请重试'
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
      <div class="hidden flex-col justify-between bg-warm-ivory p-10 lg:flex">
        <div>
          <span class="portal-seal h-12 w-12 !text-2xl" aria-hidden="true">宗</span>
          <p class="mt-10 font-serif text-3xl leading-snug text-ink">一脉相承<br />四海同心</p>
          <p class="mt-4 text-sm leading-relaxed text-ink-soft">
            注册后即可完善宗亲资料、参与社区交流，并申请宗亲认证。
          </p>
        </div>
        <div class="flex items-center gap-2 text-[11px] tracking-[0.22em] text-champagne-dark">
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
            <h1 class="font-serif text-2xl font-semibold">注册宗亲账号</h1>
            <p class="mt-1 text-sm text-ink-faint">密码至少 12 位，采用加密存储</p>
          </div>
        </div>

        <form class="mt-8 space-y-5" @submit.prevent="submit">
          <div>
            <label for="reg-username" class="mb-1 block text-sm text-ink-soft">登录名</label>
            <input
              id="reg-username"
              v-model="form.username"
              type="text"
              autocomplete="username"
              class="portal-input"
              placeholder="至少 3 个字符"
            />
          </div>
          <div>
            <label for="reg-email" class="mb-1 block text-sm text-ink-soft">邮箱（选填）</label>
            <input
              id="reg-email"
              v-model="form.email"
              type="email"
              autocomplete="email"
              class="portal-input"
              placeholder="用于找回账号"
            />
          </div>
          <div>
            <label for="reg-password" class="mb-1 block text-sm text-ink-soft">密码</label>
            <input
              id="reg-password"
              v-model="form.password"
              type="password"
              autocomplete="new-password"
              class="portal-input"
              placeholder="至少 12 位"
            />
          </div>
          <div>
            <label for="reg-confirm" class="mb-1 block text-sm text-ink-soft">确认密码</label>
            <input
              id="reg-confirm"
              v-model="form.confirm"
              type="password"
              autocomplete="new-password"
              class="portal-input"
              placeholder="再次输入密码"
            />
          </div>
          <button type="submit" class="portal-btn-primary w-full" :disabled="loading">
            {{ loading ? '注册中…' : '注册' }}
          </button>
        </form>

        <div
          class="mt-7 flex items-center justify-center gap-2 border-t border-line pt-5 text-sm text-ink-soft"
        >
          已有账号？
          <RouterLink to="/login" class="font-medium text-china hover:underline"
            >立即登录</RouterLink
          >
        </div>
      </div>
    </div>
  </div>
</template>
