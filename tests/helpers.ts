import { readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { PrismaClient } from '@prisma/client'

export const prisma = new PrismaClient()
export const BASE = 'http://localhost:3000/api/v1'

const envText = (() => {
  try {
    return readFileSync('.env', 'utf8')
  } catch {
    return ''
  }
})()

export function env(key: string): string | undefined {
  const line = envText.split(/\r?\n/).find((item) => item.startsWith(`${key}=`))
  return line?.slice(key.length + 1).replace(/^["']|["']$/g, '')
}

export interface ApiResult<T = unknown> {
  status: number
  data: T | null
  body: unknown
  headers: Headers
}

export async function request<T = unknown>(
  method: string,
  path: string,
  body?: unknown,
  token?: string,
): Promise<ApiResult<T>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (token) headers.Authorization = `Bearer ${token}`
  const response = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const text = await response.text()
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    parsed = text
  }
  const envelope = parsed as { data?: T } | undefined
  return {
    status: response.status,
    data:
      envelope && typeof envelope === 'object' && 'data' in envelope
        ? (envelope.data ?? null)
        : (parsed as T),
    body: parsed,
    headers: response.headers,
  }
}

export async function ensureApiHealthy(): Promise<void> {
  const response = await request('GET', '/health')
  if (response.status !== 200) {
    throw new Error('API 服务未运行：请先启动 npm run dev:server 或 node apps/server/dist/main')
  }
}

export async function loginAdmin(): Promise<string> {
  const response = await request<{ accessToken: string }>('POST', '/auth/login', {
    account: env('SEED_ADMIN_USERNAME'),
    password: env('SEED_ADMIN_PASSWORD'),
  })
  if (response.status !== 200 || !response.data?.accessToken) {
    throw new Error('管理员登录失败，请检查 SEED_ADMIN 环境变量')
  }
  return response.data.accessToken
}

export interface TestUser {
  id: string
  username: string
  password: string
  token: string
}

export async function createUser(prefix: string): Promise<TestUser> {
  const username = `zqh_t_${prefix}_${Date.now().toString().slice(-8)}_${randomUUID().slice(0, 4)}`
  const password = 'VerifyPass2026!'
  const registered = await request('POST', '/auth/register', { username, password })
  if (registered.status !== 201 && registered.status !== 200) {
    throw new Error(`创建测试用户失败: ${registered.status}`)
  }
  const logged = await request<{ accessToken: string }>('POST', '/auth/login', {
    account: username,
    password,
  })
  if (logged.status !== 200 || !logged.data?.accessToken) {
    throw new Error(`测试用户登录失败: ${logged.status}`)
  }
  const user = await prisma.user.findUnique({ where: { username }, select: { id: true } })
  if (!user) throw new Error('测试用户未落库')
  return { id: user.id, username, password, token: logged.data.accessToken }
}

export async function assignRole(
  userId: string,
  roleCode: string,
  scopeType: 'ALL' | 'REGION' | 'CLAN' | 'ORGANIZATION' | 'SELF',
  scopeValue?: string,
  scopeId?: string,
): Promise<void> {
  const role = await prisma.role.findUnique({ where: { code: roleCode }, select: { id: true } })
  if (!role) throw new Error(`角色 ${roleCode} 不存在，请先执行 seed`)
  await prisma.userRole.create({
    data: {
      userId,
      roleId: role.id,
      scopeType,
      scopeValue: scopeValue ?? null,
      scopeId: scopeId ?? null,
    },
  })
}

export async function deleteUser(userId: string): Promise<void> {
  await prisma.user.deleteMany({ where: { id: userId } })
}

export function unique(prefix: string): string {
  return `${prefix}-${Date.now().toString().slice(-8)}-${randomUUID().slice(0, 6)}`
}
