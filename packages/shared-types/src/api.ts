/** 统一响应、分页与错误码契约。前后端必须共用，禁止各自手写。 */

export interface ApiResponse<T = unknown> {
  code: number
  message: string
  data: T
  meta?: Record<string, unknown>
}

export interface PaginationQuery {
  page?: number
  pageSize?: number
  keyword?: string
  sortBy?: string
  sortOrder?: 'asc' | 'desc'
}

export interface PagedResult<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export function paginate<T>(
  items: T[],
  total: number,
  page: number,
  pageSize: number,
): PagedResult<T> {
  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  }
}

export enum ErrorCode {
  SUCCESS = 0,
  BAD_REQUEST = 40000,
  UNAUTHORIZED = 40100,
  FORBIDDEN = 40300,
  NOT_FOUND = 40400,
  CONFLICT = 40900,
  VALIDATION = 42200,
  RATE_LIMIT = 42900,
  INTERNAL = 50000,
}

export const ERROR_MESSAGES: Record<number, string> = {
  [ErrorCode.SUCCESS]: '成功',
  [ErrorCode.BAD_REQUEST]: '请求参数错误',
  [ErrorCode.UNAUTHORIZED]: '请先登录',
  [ErrorCode.FORBIDDEN]: '没有权限执行此操作',
  [ErrorCode.NOT_FOUND]: '资源不存在',
  [ErrorCode.CONFLICT]: '资源冲突或已存在',
  [ErrorCode.VALIDATION]: '数据校验失败',
  [ErrorCode.RATE_LIMIT]: '操作过于频繁，请稍后重试',
  [ErrorCode.INTERNAL]: '服务器内部错误',
}

export class ApiError extends Error {
  constructor(
    public readonly code: number,
    message?: string,
    public readonly details?: unknown,
  ) {
    super(message ?? ERROR_MESSAGES[code] ?? '未知错误')
    this.name = 'ApiError'
  }
}

/** 权限键统一格式：模块:动作，例如 post:review */
export type PermissionKey = `${string}:${string}`

export interface PublicStats {
  users: number
  posts: number
  clans: number
  organizations: number
  enterprises: number
  events: number
}
