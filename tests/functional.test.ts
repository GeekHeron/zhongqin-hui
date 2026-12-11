import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  BASE,
  createUser,
  deleteUser,
  ensureApiHealthy,
  env,
  loginAdmin,
  prisma,
  request,
  unique,
  type TestUser,
} from './helpers'

let adminToken: string
let user: TestUser
const createdPostIds: string[] = []
const createdEventIds: string[] = []
const createdEnterpriseApplicationIds: string[] = []

beforeAll(async () => {
  await ensureApiHealthy()
  adminToken = await loginAdmin()
  user = await createUser('func')
})

afterAll(async () => {
  for (const id of createdPostIds) {
    await prisma.like.deleteMany({ where: { targetType: 'POST', targetId: id } })
    await prisma.favorite.deleteMany({ where: { targetType: 'POST', targetId: id } })
    await prisma.report.deleteMany({ where: { targetType: 'POST', targetId: id } })
  }
  await prisma.post.deleteMany({ where: { id: { in: createdPostIds } } })
  await prisma.eventRegistration.deleteMany({ where: { eventId: { in: createdEventIds } } })
  await prisma.event.deleteMany({ where: { id: { in: createdEventIds } } })
  await prisma.enterpriseApplication.deleteMany({
    where: { id: { in: createdEnterpriseApplicationIds } },
  })
  await prisma.memberVerification.deleteMany({ where: { userId: user.id } })
  await prisma.auditLog.deleteMany({
    where: { targetId: { in: [...createdPostIds, ...createdEventIds] } },
  })
  await prisma.reviewRecord.deleteMany({
    where: { targetId: { in: [...createdPostIds, ...createdEventIds] } },
  })
  await deleteUser(user.id)
  await prisma.$disconnect()
})

describe('阶段六 · 认证与令牌功能测试', () => {
  it('注册与登录返回真实令牌，/auth/me 可识别用户', async () => {
    const me = await request<{ username: string }>('GET', '/auth/me', undefined, user.token)
    expect(me.status).toBe(200)
    expect(me.data?.username).toBe(user.username)
  })

  it('弱密码注册被拒绝', async () => {
    const result = await request('POST', '/auth/register', {
      username: unique('weak'),
      password: '123456',
    })
    expect(result.status).toBe(400)
  })

  it('错误密码登录被拒绝', async () => {
    const result = await request('POST', '/auth/login', {
      account: user.username,
      password: 'WrongPassword2026!',
    })
    expect([400, 401]).toContain(result.status)
  })

  it('未携带令牌访问受保护接口被拒绝', async () => {
    const result = await request('GET', '/users/me')
    expect([401, 403]).toContain(result.status)
  })
})

describe('阶段六 · 用户资料与宗亲认证功能测试', () => {
  it('用户资料可真实写入数据库并回读', async () => {
    const bio = `功能测试简介-${unique('bio')}`
    const updated = await request('PUT', '/users/me/profile', { bio }, user.token)
    expect(updated.status).toBe(200)
    const fetched = await request<{ bio: string | null }>('GET', '/users/me', undefined, user.token)
    expect(fetched.status).toBe(200)
    expect(fetched.data?.bio).toBe(bio)
  })

  it('宗亲认证申请真实落库并待审核', async () => {
    const surname = await prisma.surname.findFirst({ select: { id: true } })
    expect(surname).not.toBeNull()
    const applied = await request(
      'POST',
      '/member-verifications',
      {
        realName: '验证宗亲',
        surnameId: surname!.id,
        province: '广东省',
        city: '广州市',
      },
      user.token,
    )
    expect([200, 201]).toContain(applied.status)
    const mine = await request<{ reviewStatus: string }>(
      'GET',
      '/member-verifications/me',
      undefined,
      user.token,
    )
    expect(mine.status).toBe(200)
    expect(mine.data?.reviewStatus).toBe('PENDING')
  })
})

describe('阶段六 · 前台业务接口功能测试', () => {
  it('姓氏大全返回真实种子数据', async () => {
    const result = await request<{ items: Array<{ name: string }> }>('GET', '/surnames?pageSize=10')
    expect(result.status).toBe(200)
    expect((result.data?.items ?? []).length).toBeGreaterThan(0)
  })

  it('家族与族谱接口可用', async () => {
    const result = await request<{ items: unknown[] }>('GET', '/genealogy/clans?pageSize=10')
    expect(result.status).toBe(200)
    expect(result.data).toBeDefined()
  })

  it('公益声明明确禁用募捐且无支付入口', async () => {
    const result = await request<{ disclaimer: string; donationEnabled: false }>(
      'GET',
      '/charity/disclaimer',
    )
    expect(result.status).toBe(200)
    expect(result.data?.donationEnabled).toBe(false)
    expect(result.data?.disclaimer).toContain('不开展资金募集')
  })

  it('文化文章分类与列表可用', async () => {
    const categories = await request<Array<{ slug: string }>>('GET', '/culture/categories')
    expect(categories.status).toBe(200)
    expect((categories.data ?? []).some((item) => item.slug === 'news')).toBe(true)
  })

  it('活动可发布报名并写入真实报名记录', async () => {
    const title = unique('功能测试活动')
    const created = await request<{ id: string }>(
      'POST',
      '/events',
      {
        title,
        category: 'CULTURE',
        startAt: new Date(Date.now() + 3 * 86400000).toISOString(),
        endAt: new Date(Date.now() + 4 * 86400000).toISOString(),
        location: '广州体育馆',
        maxAttendees: 10,
      },
      user.token,
    )
    expect([200, 201]).toContain(created.status)
    const eventId = created.data!.id
    createdEventIds.push(eventId)

    const approved = await request('POST', `/admin/events/${eventId}/approve`, {}, adminToken)
    expect(approved.status).toBe(200)

    const registered = await request<{ id: string }>(
      'POST',
      `/events/${eventId}/register`,
      {
        name: '功能测试报名人',
        phone: '13800001111',
      },
      user.token,
    )
    expect([200, 201]).toContain(registered.status)

    const row = await prisma.eventRegistration.findUnique({
      where: { id: registered.data!.id },
      select: { eventId: true },
    })
    expect(row?.eventId).toBe(eventId)
  })
})

describe('阶段六 · 社区动态功能测试', () => {
  it('动态从提交、审核到前台可见的完整链路', async () => {
    const title = unique('功能测试动态')
    const created = await request<{ id: string }>(
      'POST',
      '/community/posts',
      {
        title,
        content: `接口测试正文-${title}`,
        status: 'PENDING',
        visibility: 'PUBLIC',
        regionProvince: '广东省',
        regionCity: '广州市',
      },
      user.token,
    )
    expect([200, 201]).toContain(created.status)
    const postId = created.data!.id
    createdPostIds.push(postId)

    const approved = await request('POST', `/admin/posts/${postId}/approve`, {}, adminToken)
    expect(approved.status).toBe(200)

    const listed = await request<{ items: Array<{ id: string }> }>(
      'GET',
      `/community/posts?keyword=${encodeURIComponent(title)}`,
    )
    expect(listed.status).toBe(200)
    expect((listed.data?.items ?? []).some((item) => item.id === postId)).toBe(true)
  })

  it('评论、点赞、收藏与举报均可真实写入', async () => {
    const postId = createdPostIds[0]
    expect(postId).toBeTruthy()

    const comment = await request<{ id: string }>(
      'POST',
      `/community/posts/${postId}/comments`,
      {
        content: `功能测试评论-${unique('c')}`,
      },
      user.token,
    )
    expect([200, 201]).toContain(comment.status)

    const liked = await request<{ liked: boolean }>(
      'POST',
      `/community/posts/${postId}/like`,
      {},
      user.token,
    )
    expect(liked.status).toBe(200)
    expect(liked.data?.liked).toBe(true)

    const favorited = await request<{ favorited: boolean }>(
      'POST',
      `/community/posts/${postId}/favorite`,
      {},
      user.token,
    )
    expect(favorited.status).toBe(200)
    expect(favorited.data?.favorited).toBe(true)

    const reported = await request<{ id: string }>(
      'POST',
      '/community/reports',
      {
        targetType: 'POST',
        targetId: postId,
        reason: 'SPAM',
        description: '功能测试举报',
      },
      user.token,
    )
    expect([200, 201]).toContain(reported.status)
    const count = await prisma.report.count({ where: { targetType: 'POST', targetId: postId } })
    expect(count).toBeGreaterThan(0)
  })
})

describe('阶段六 · 后台数据接口功能测试', () => {
  it('数据驾驶舱返回真实聚合数据', async () => {
    const result = await request<{ metrics: { users: number } }>(
      'GET',
      '/admin/dashboard',
      undefined,
      adminToken,
    )
    expect(result.status).toBe(200)
    expect(result.data?.metrics.users).toBeGreaterThan(0)
  })

  it('Swagger 文档可访问', async () => {
    const response = await fetch(`${BASE.replace('/api/v1', '')}/api/docs`)
    expect(response.status).toBe(200)
    expect(env('APP_PORT')).toBeTruthy()
  })
})
