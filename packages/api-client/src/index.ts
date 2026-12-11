import axios, { type AxiosError, type AxiosInstance, type InternalAxiosRequestConfig } from 'axios'
import { ApiError, ErrorCode, type ApiResponse } from '@zqh/shared-types'

export interface ApiClientConfig {
  baseURL: string
  getAccessToken?: () => string | null
  /** 401 时调用；成功后用新令牌重试原请求一次。返回 null 表示刷新失败。 */
  refreshAccessToken?: () => Promise<string | null>
  onUnauthorized?: () => void
  timeout?: number
}

interface RetryConfig extends InternalAxiosRequestConfig {
  _retry?: boolean
}

// 这些接口本身失败时不得再触发刷新，避免死循环
const NO_REFRESH_PATHS = ['/auth/login', '/auth/refresh', '/auth/register']

/** 创建统一 HTTP 客户端：注入 Token、解包统一响应、401 自动刷新重试、归一化错误。 */
export function createApiClient(config: ApiClientConfig): AxiosInstance {
  const client = axios.create({
    baseURL: config.baseURL,
    timeout: config.timeout ?? 15000,
    headers: { 'Content-Type': 'application/json' },
    withCredentials: true,
  })

  client.interceptors.request.use((request: InternalAxiosRequestConfig) => {
    const token = config.getAccessToken?.()
    if (token) request.headers.set('Authorization', `Bearer ${token}`)
    return request
  })

  client.interceptors.response.use(
    (response) => {
      const body = response.data as ApiResponse<unknown>
      if (body && typeof body === 'object' && 'code' in body) {
        if (body.code !== ErrorCode.SUCCESS) {
          if (body.code === ErrorCode.UNAUTHORIZED) config.onUnauthorized?.()
          return Promise.reject(new ApiError(body.code, body.message))
        }
        return body.data
      }
      return response.data
    },
    async (error: AxiosError<ApiResponse<unknown>>) => {
      const original = error.config as RetryConfig | undefined
      const status = error.response?.status
      const body = error.response?.data
      const url = original?.url ?? ''
      const shouldTryRefresh =
        status === 401 &&
        original &&
        !original._retry &&
        config.refreshAccessToken &&
        !NO_REFRESH_PATHS.some((path) => url.includes(path))

      if (shouldTryRefresh && original) {
        original._retry = true
        try {
          const refresh = config.refreshAccessToken
          const token = refresh ? await refresh() : null
          if (token) {
            original.headers.set('Authorization', `Bearer ${token}`)
            return client.request(original)
          }
        } catch {
          // 刷新失败，走下方未授权处理
        }
        config.onUnauthorized?.()
        return Promise.reject(new ApiError(ErrorCode.UNAUTHORIZED))
      }

      if (body && typeof body.code === 'number') {
        return Promise.reject(new ApiError(body.code, body.message))
      }
      if (status === 401) {
        config.onUnauthorized?.()
        return Promise.reject(new ApiError(ErrorCode.UNAUTHORIZED))
      }
      return Promise.reject(new ApiError(ErrorCode.INTERNAL, error.message))
    },
  )

  return client
}

// 默认客户端的认证处理器，由应用层在初始化时注入
let tokenProvider: (() => string | null) | undefined
let refreshHandler: (() => Promise<string | null>) | undefined
let unauthorizedHandler: (() => void) | undefined

/** 为默认客户端绑定认证处理器（在 pinia 初始化后调用）。 */
export function configureAuth(handlers: {
  getAccessToken?: () => string | null
  refreshAccessToken?: () => Promise<string | null>
  onUnauthorized?: () => void
}): void {
  tokenProvider = handlers.getAccessToken
  refreshHandler = handlers.refreshAccessToken
  unauthorizedHandler = handlers.onUnauthorized
}

/** 默认客户端：浏览器中使用；认证处理器通过 configureAuth 注入。 */
export const apiClient = createApiClient({
  baseURL: '/api/v1',
  getAccessToken: () => tokenProvider?.() ?? null,
  refreshAccessToken: () => refreshHandler?.() ?? Promise.resolve(null),
  onUnauthorized: () => unauthorizedHandler?.(),
})
