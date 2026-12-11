import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  assignRole,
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
let normalUser: TestUser
let reviewer: TestUser
let regionAdmin: TestUser
const createdPostIds: string[] = []
const outOfScopePostIds: string[] = []

const ADMIN_LIST_ENDPOINTS = [
  '/admin/users',
  '/admin/roles',
  '/admin/surnames',
  '/admin/clans',
  '/admin/organizations',
  '/admin/enterprises',
  '/admin/jobs',
  '/admin/business-projects',
  '/admin/charity-projects',
  '/admin/events',
  '/admin/event-registrations',
  '/admin/posts',
  '/admin/comments',
  '/admin/reports',
  '/admin/articles',
  '/admin/news',
  '/admin/banners',
  '/admin/navigation',
  '/admin/friend-links',
  '/admin/notifications',
  '/admin/audit-logs',
  '/admin/settings',
  '/admin/backups',
]

beforeAll(async () => {
  await ensureApiHealthy()
  adminToken = await loginAdmin()
  normalUser = await createUser('perm_normal')
  reviewer = await createUser('perm_reviewer')
  regionAdmin = await createUser('perm_region')
  await assignRole(reviewer.id, 'CONTENT_REVIEWER', 'SELF')
  await assignRole(regionAdmin.id, 'REGION_ADMIN', 'REGION', '广东省/广州市')
})

afterAll(async () => {
  await prisma.report.deleteMany({
    where: { reporterId: { in: [normalUser.id, reviewer.id, regionAdmin.id] } },
  })
  await prisma.post.deleteMany({ where: { id: { in: createdPostIds } } })
  await prisma.auditLog.deleteMany({ where: { targetId: { in: createdPostIds } } })
  await prisma.reviewRecord.deleteMany({ where: { targetId: { in: createdPostIds } } })
  for (const user of [normalUser, reviewer, regionAdmin]) await deleteUser(user.id)
  await prisma.$disconnect()
})

async function createPost(title: string, province: string, city: string): Promise<string> {
  const created = await request<{ id: string }>(
    'POST',
    '/community/posts',
    {
      title,
      content: `权限测试正文-${title}`,
      status: 'PENDING',
      visibility: 'PUBLIC',
      regionProvince: province,
      regionCity: city,
    },
    normalUser.token,
  )
  expect([200, 201]).toContain(created.status)
  const id = created.data!.id
  createdPostIds.push(id)
  if (province !== '广东省') outOfScopePostIds.push(id)
  await request('POST', `/admin/posts/${id}/approve`, {}, adminToken)
  return id
}

describe('阶段六 · RBAC 权限边界测试', () => {
  it('普通用户访问全部后台列表均被拒绝', async () => {
    for (const path of ADMIN_LIST_ENDPOINTS) {
      const result = await request('GET', path, undefined, normalUser.token)
      expect(result.status, `GET ${path}`).toBe(403)
    }
  })

  it('普通用户执行后台写操作被拒绝', async () => {
    const postId = await createPost(unique('权限写操作'), '广东省', '广州市')
    const approve = await request('POST', `/admin/posts/${postId}/approve`, {}, normalUser.token)
    expect(approve.status).toBe(403)
    const remove = await request('DELETE', `/admin/posts/${postId}`, undefined, normalUser.token)
    expect(remove.status).toBe(403)
  })

  it('内容审核员可查看与审核，但不能编辑或删除', async () => {
    const list = await request('GET', '/admin/posts?pageSize=5', undefined, reviewer.token)
    expect(list.status).toBe(200)

    const postId = await createPost(unique('审核员测试'), '广东省', '广州市')
    const approve = await request('POST', `/admin/posts/${postId}/hide`, {}, reviewer.token)
    expect(approve.status).toBe(200)

    const edit = await request(
      'PUT',
      `/admin/posts/${postId}`,
      { title: '越权编辑' },
      reviewer.token,
    )
    expect(edit.status).toBe(403)
    const remove = await request('DELETE', `/admin/posts/${postId}`, undefined, reviewer.token)
    expect(remove.status).toBe(403)
  })

  it('内容审核员不能访问系统配置与备份', async () => {
    const settings = await request('GET', '/admin/settings', undefined, reviewer.token)
    expect(settings.status).toBe(403)
    const backups = await request('GET', '/admin/backups', undefined, reviewer.token)
    expect(backups.status).toBe(403)
  })
})

describe('阶段六 · 数据范围强制过滤测试', () => {
  it('地区管理员只能看到授权省份的动态，外省详情返回 404', async () => {
    const localTitle = unique('广东动态')
    const otherTitle = unique('河南动态')
    const localId = await createPost(localTitle, '广东省', '广州市')
    const otherId = await createPost(otherTitle, '河南省', '洛阳市')

    const list = await request<{ items: Array<{ id: string; regionProvince: string }> }>(
      'GET',
      '/admin/posts?pageSize=100',
      undefined,
      regionAdmin.token,
    )
    expect(list.status).toBe(200)
    const items = list.data?.items ?? []
    expect(items.some((item) => item.id === localId)).toBe(true)
    expect(items.some((item) => item.id === otherId)).toBe(false)
    expect(items.every((item) => item.regionProvince === '广东省')).toBe(true)

    const detail = await request('GET', `/admin/posts/${otherId}`, undefined, regionAdmin.token)
    expect(detail.status).toBe(404)
  })

  it('地区管理员的评论列表按关联动态范围过滤', async () => {
    const list = await request<{ items: Array<{ postId: string }> }>(
      'GET',
      '/admin/comments?pageSize=100',
      undefined,
      regionAdmin.token,
    )
    expect(list.status).toBe(200)
    expect((list.data?.items ?? []).every((item) => !outOfScopePostIds.includes(item.postId))).toBe(
      true,
    )
  })

  it('越权举报详情返回 404', async () => {
    const postId = await createPost(unique('举报测试'), '河南省', '洛阳市')
    const reported = await request<{ id: string }>(
      'POST',
      '/community/reports',
      {
        targetType: 'POST',
        targetId: postId,
        reason: 'OTHER',
        description: '权限测试举报',
      },
      normalUser.token,
    )
    expect([200, 201]).toContain(reported.status)
    const detail = await request(
      'GET',
      `/admin/reports/${reported.data!.id}`,
      undefined,
      regionAdmin.token,
    )
    expect(detail.status).toBe(404)
  })
})

describe('阶段六 · 审计轨迹验证', () => {
  it('后台审核动作真实写入审计日志与审核记录', async () => {
    const postId = await createPost(unique('审计测试'), '广东省', '广州市')
    const detail = await request<{
      auditLogs: Array<{ action: string }>
      reviewRecords: Array<{ action: string }>
    }>('GET', `/admin/posts/${postId}`, undefined, adminToken)
    expect(detail.status).toBe(200)
    expect((detail.data?.auditLogs ?? []).some((log) => log.action === 'post:approve')).toBe(true)
    expect((detail.data?.reviewRecords ?? []).length).toBeGreaterThan(0)
  })
})
