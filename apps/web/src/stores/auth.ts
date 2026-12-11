import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type { AuthUser, LoginRequest, RegisterRequest, TokenPair } from '@zqh/shared-types'
import { apiClient } from '@zqh/api-client'

/**
 * 认证状态：访问令牌仅存内存（不写 localStorage，降低 XSS 风险）；
 * 刷新令牌由后端下发到 HttpOnly Cookie，前端无法读取。
 */
export const useAuthStore = defineStore('auth', () => {
  const user = ref<AuthUser | null>(null)
  const accessToken = ref<string | null>(null)
  const initialized = ref(false)
  let refreshPromise: Promise<string> | null = null

  const isLoggedIn = computed(() => Boolean(accessToken.value && user.value))

  function setTokens(tokens: TokenPair): void {
    accessToken.value = tokens.accessToken
  }

  async function login(payload: LoginRequest): Promise<void> {
    const tokens = await apiClient.post<TokenPair, TokenPair>('/auth/login', payload)
    setTokens(tokens)
    user.value = await apiClient.get<AuthUser, AuthUser>('/auth/me')
  }

  async function register(payload: RegisterRequest): Promise<void> {
    await apiClient.post<AuthUser, AuthUser>('/auth/register', payload)
    await login({ account: payload.username, password: payload.password })
  }

  /** 刷新访问令牌；并发调用共享同一个 Promise，避免重复刷新。 */
  async function refresh(): Promise<string> {
    if (refreshPromise) return refreshPromise
    refreshPromise = (async () => {
      const tokens = await apiClient.post<TokenPair, TokenPair>('/auth/refresh', {})
      setTokens(tokens)
      return tokens.accessToken
    })()
    try {
      return await refreshPromise
    } finally {
      refreshPromise = null
    }
  }

  async function logout(): Promise<void> {
    try {
      await apiClient.post('/auth/logout', {})
    } finally {
      user.value = null
      accessToken.value = null
    }
  }

  /** 应用启动时尝试用 Cookie 恢复登录态。 */
  async function init(): Promise<void> {
    if (initialized.value) return
    initialized.value = true
    try {
      await refresh()
      user.value = await apiClient.get<AuthUser, AuthUser>('/auth/me')
    } catch {
      user.value = null
      accessToken.value = null
    }
  }

  function getAccessToken(): string | null {
    return accessToken.value
  }

  function handleUnauthorized(): void {
    user.value = null
    accessToken.value = null
  }

  return {
    user,
    accessToken,
    initialized,
    isLoggedIn,
    login,
    register,
    refresh,
    logout,
    init,
    getAccessToken,
    handleUnauthorized,
  }
})
