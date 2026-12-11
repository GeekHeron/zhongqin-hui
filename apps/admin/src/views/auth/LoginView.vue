<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { ApiError } from '@zqh/shared-types'
import { useAdminAuthStore } from '../../stores/auth'

const router = useRouter()
const route = useRoute()
const auth = useAdminAuthStore()
const formRef = ref<FormInstance>()
const submitting = ref(false)
const form = reactive({ account: '', password: '' })

const rules: FormRules = {
  account: [{ required: true, message: '请输入账号', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }],
}

async function submit(): Promise<void> {
  if (!formRef.value) return
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return

  submitting.value = true
  try {
    await auth.login({ account: form.account, password: form.password })
    const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/'
    await router.replace(redirect)
    ElMessage.success('登录成功')
  } catch (error) {
    ElMessage.error(
      error instanceof ApiError || error instanceof Error ? error.message : '登录失败，请稍后重试',
    )
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div
    class="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#F4F1EB] px-4"
  >
    <div
      class="pointer-events-none absolute right-0 top-0 h-64 w-64 rounded-full border border-champagne/30"
      aria-hidden="true"
    />
    <div class="relative w-full max-w-md">
      <div class="mb-6 text-center">
        <div class="relative mx-auto flex h-14 w-14 items-center justify-center" aria-hidden="true">
          <span class="absolute inset-0 rounded-seal border border-champagne/50" />
          <span
            class="flex h-11 w-11 items-center justify-center rounded-xl bg-china font-serif text-xl text-white"
            >宗</span
          >
        </div>
        <h1 class="mt-4 font-serif text-xl font-semibold tracking-wide">中华宗亲汇 · 管理后台</h1>
        <p class="mt-1 text-xs text-ink-faint">仅限平台授权管理员登录 · 操作全程审计</p>
      </div>

      <div class="admin-card !p-5">
        <el-form
          ref="formRef"
          :model="form"
          :rules="rules"
          label-position="top"
          @submit.prevent="submit"
        >
          <el-form-item label="账号" prop="account">
            <el-input v-model="form.account" autocomplete="username" placeholder="用户名或邮箱" />
          </el-form-item>
          <el-form-item label="密码" prop="password">
            <el-input
              v-model="form.password"
              type="password"
              autocomplete="current-password"
              show-password
              placeholder="请输入密码"
              @keyup.enter="submit"
            />
          </el-form-item>
          <el-button type="primary" class="w-full" :loading="submitting" @click="submit">
            登录后台
          </el-button>
        </el-form>
        <p class="mt-4 text-xs text-ink-faint">
          登录态与前台共享；操作将记录审计日志，请勿共享账号。
        </p>
      </div>
    </div>
  </div>
</template>
