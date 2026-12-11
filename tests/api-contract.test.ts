import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  createUser,
  deleteUser,
  ensureApiHealthy,
  loginAdmin,
  prisma,
  request,
  unique,
  type TestUser,
} from './helpers'

let adminToken: string
let user: TestUser

beforeAll(async () => {
  await ensureApiHealthy()
  adminToken = await loginAdmin()
  user = await createUser('contract')
})

afterAll(async () => {
  await deleteUser(user.id)
  await prisma.$disconnect()
})

describe('阶段六 · 接口契约测试', () => {
  it('成功响应统一为 code/message/data 结构', async () => {
    const response = await request('GET', '/charity/disclaimer')
    expect(response.status).toBe(200)
    expect(response.body).toMatchObject({ code: 0, message: '成功' })
    expect(response.body).toHaveProperty('data')
  })

  it('公开列表返回标准分页字段', async () => {
    const response = await request<{
      items: unknown[]
      total: number
      page: number
      pageSize: number
      totalPages: number
    }>('GET', '/surnames?page=1&pageSize=5')
    expect(response.status).toBe(200)
    expect(Array.isArray(response.data?.items)).toBe(true)
    expect(typeof response.data?.total).toBe('number')
    expect(response.data?.page).toBe(1)
    expect(response.data?.pageSize).toBe(5)
    expect(response.data?.totalPages).toBeGreaterThanOrEqual(1)
  })

  it('后台列表同样返回标准分页字段', async () => {
    const response = await request<{
      items: unknown[]
      total: number
      page: number
      pageSize: number
    }>('GET', '/admin/users?page=1&pageSize=5', undefined, adminToken)
    expect(response.status).toBe(200)
    expect(Array.isArray(response.data?.items)).toBe(true)
    expect(response.data?.total).toBeGreaterThan(0)
    expect(response.data?.pageSize).toBe(5)
  })

  it('参数校验失败返回 400 与业务错误码', async () => {
    const response = await request('POST', '/auth/register', {
      username: unique('invalid'),
      password: 'short',
    })
    expect(response.status).toBe(400)
    expect(response.body).toHaveProperty('code')
    expect(typeof (response.body as { code?: number }).code).toBe('number')
  })

  it('不存在的资源返回 404', async () => {
    const response = await request('GET', '/surnames/00000000-0000-4000-8000-000000000000')
    expect(response.status).toBe(404)
  })

  it('非法分页参数被拒绝', async () => {
    const response = await request('GET', '/surnames?page=0&pageSize=500')
    expect(response.status).toBe(400)
  })

  it('未知字段被全局白名单拒绝', async () => {
    const response = await request(
      'POST',
      '/admin/settings',
      {
        key: `contract_${Date.now()}`,
        value: { value: 1 },
        category: 'test',
        maliciousField: 'x',
      },
      adminToken,
    )
    expect(response.status).toBe(400)
  })

  it('Swagger JSON 文档可访问且标注版本', async () => {
    const response = await fetch('http://localhost:3000/api/docs-json')
    expect(response.status).toBe(200)
    const doc = (await response.json()) as {
      info?: { version?: string }
      paths?: Record<string, unknown>
    }
    expect(doc.info?.version).toBe('1.0')
    expect(Object.keys(doc.paths ?? {}).some((path) => path.includes('/admin/'))).toBe(true)
  })
})
