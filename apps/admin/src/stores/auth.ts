import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type { AuthUser, LoginRequest, TokenPair } from '@zqh/shared-types'
import { apiClient } from '@zqh/api-client'

const ADMIN_ROLES = new Set([
  'SUPER_ADMIN',
  'PLATFORM_ADMIN',
  'CONTENT_REVIEWER',
  'REGION_ADMIN',
  'CLAN_ADMIN',
  'ORG_LEADER',
])

/** 后台认证态：Access Token 只在内存，Refresh Token 由 HttpOnly Cookie 承载。 */
export const useAdminAuthStore = defineStore('admin-auth', () => {
  const user = ref<AuthUser | null>(null)
  const accessToken = ref<string | null>(null)
  const initialized = ref(false)
  let refreshPromise: Promise<string> | null = null

  const isLoggedIn = computed(() => Boolean(accessToken.value && user.value))
  const isAdmin = computed(() => user.value?.roles.some((role) => ADMIN_ROLES.has(role)) ?? false)

  function setTokens(tokens: TokenPair): void {
    accessToken.value = tokens.accessToken
  }

  async function login(payload: LoginRequest): Promise<void> {
    const tokens = await apiClient.post<TokenPair, TokenPair>('/auth/login', payload)
    setTokens(tokens)
    user.value = await apiClient.get<AuthUser, AuthUser>('/auth/me')
    if (!isAdmin.value) {
      await logout()
      throw new Error('该账号没有后台访问权限')
    }
  }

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

  async function init(): Promise<void> {
    if (initialized.value) return
    initialized.value = true
    try {
      await refresh()
      const profile = await apiClient.get<AuthUser, AuthUser>('/auth/me')
      user.value = profile.roles.some((role: string) => ADMIN_ROLES.has(role)) ? profile : null
      if (!user.value) accessToken.value = null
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
    isAdmin,
    login,
    refresh,
    logout,
    init,
    getAccessToken,
    handleUnauthorized,
  }
})
