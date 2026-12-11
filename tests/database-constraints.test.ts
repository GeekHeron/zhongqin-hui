import { randomUUID } from 'node:crypto'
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
let dbUser: TestUser
let apiUser: TestUser
let enterpriseId: string
let parentOrgId: string
let childOrgId: string
let eventId: string
const createdPostIds: string[] = []

beforeAll(async () => {
  await ensureApiHealthy()
  adminToken = await loginAdmin()
  dbUser = await createUser('db_direct')
  apiUser = await createUser('db_api')
})

afterAll(async () => {
  await prisma.like.deleteMany({ where: { userId: { in: [dbUser.id, apiUser.id] } } })
  await prisma.favorite.deleteMany({ where: { userId: { in: [dbUser.id, apiUser.id] } } })
  await prisma.report.deleteMany({ where: { reporterId: { in: [dbUser.id, apiUser.id] } } })
  await prisma.post.deleteMany({ where: { id: { in: createdPostIds } } })
  await prisma.auditLog.deleteMany({ where: { targetId: { in: createdPostIds } } })
  await prisma.reviewRecord.deleteMany({ where: { targetId: { in: createdPostIds } } })
  await prisma.eventRegistration.deleteMany({ where: { eventId } })
  await prisma.event.deleteMany({ where: { id: eventId } })
  if (childOrgId) await prisma.organization.deleteMany({ where: { id: childOrgId } })
  if (parentOrgId) await prisma.organization.deleteMany({ where: { id: parentOrgId } })
  if (enterpriseId) await prisma.enterprise.deleteMany({ where: { id: enterpriseId } })
  await deleteUser(dbUser.id)
  await deleteUser(apiUser.id)
  await prisma.$disconnect()
})

describe('阶段六 · 数据库唯一约束测试', () => {
  it('用户名唯一约束生效（P2002）', async () => {
    await expect(
      prisma.user.create({
        data: { username: dbUser.username, passwordHash: 'hash' },
      }),
    ).rejects.toMatchObject({ code: 'P2002' })
  })

  it('用户角色复合唯一约束生效（P2002）', async () => {
    const role = await prisma.role.findUniqueOrThrow({ where: { code: 'VERIFIED_MEMBER' } })
    await prisma.userRole.create({
      data: { userId: dbUser.id, roleId: role.id, scopeType: 'SELF' },
    })
    await expect(
      prisma.userRole.create({
        data: { userId: dbUser.id, roleId: role.id, scopeType: 'SELF' },
      }),
    ).rejects.toMatchObject({ code: 'P2002' })
  })

  it('活动报名 (eventId,userId) 复合唯一约束生效', async () => {
    const created = await prisma.event.create({
      data: {
        title: unique('DB约束活动'),
        category: 'CULTURE',
        startAt: new Date(Date.now() + 86400000),
        endAt: new Date(Date.now() + 2 * 86400000),
        location: '广州',
        status: 'PUBLISHED',
      },
    })
    eventId = created.id
    await prisma.eventRegistration.create({
      data: { eventId, userId: dbUser.id, name: '约束测试', phone: 'hash' },
    })
    await expect(
      prisma.eventRegistration.create({
        data: { eventId, userId: dbUser.id, name: '重复报名', phone: 'hash' },
      }),
    ).rejects.toMatchObject({ code: 'P2002' })
  })

  it('点赞 (userId,targetType,targetId) 唯一约束生效', async () => {
    const targetId = randomUUID()
    await prisma.like.create({
      data: { userId: dbUser.id, targetType: 'POST', targetId },
    })
    await expect(
      prisma.like.create({
        data: { userId: dbUser.id, targetType: 'POST', targetId },
      }),
    ).rejects.toMatchObject({ code: 'P2002' })
  })

  it('系统配置键唯一约束生效（种子键不可重复创建）', async () => {
    await expect(
      prisma.systemSetting.create({
        data: { key: 'site.name', value: { value: '重名' }, category: 'test' },
      }),
    ).rejects.toMatchObject({ code: 'P2002' })
  })
})

describe('阶段六 · 外键级联与 SetNull 测试', () => {
  it('删除用户级联清理角色、通知与报名记录', async () => {
    const victim = await createUser('db_cascade')
    await prisma.notification.create({
      data: { userId: victim.id, type: 'SYSTEM', title: '约束测试', content: '级联验证' },
    })
    await prisma.eventRegistration.create({
      data: { eventId, userId: victim.id, name: '级联测试', phone: 'hash' },
    })

    await prisma.user.delete({ where: { id: victim.id } })
    expect(await prisma.notification.count({ where: { userId: victim.id } })).toBe(0)
    expect(await prisma.userRole.count({ where: { userId: victim.id } })).toBe(0)
    expect(await prisma.eventRegistration.count({ where: { userId: victim.id } })).toBe(0)
  })

  it('删除企业级联清理招聘与商务合作项目', async () => {
    const category = await prisma.enterpriseCategory.findFirstOrThrow()
    const enterprise = await prisma.enterprise.create({
      data: {
        name: unique('DB约束企业'),
        categoryId: category.id,
        ownerUserId: dbUser.id,
        status: 'ACTIVE',
      },
    })
    enterpriseId = enterprise.id
    await prisma.job.create({
      data: {
        enterpriseId,
        title: '约束测试岗位',
        jobType: 'FULL_TIME',
        status: 'DRAFT',
      },
    })
    await prisma.businessProject.create({
      data: {
        enterpriseId,
        title: '约束测试项目',
        projectType: 'COOPERATION',
        status: 'DRAFT',
      },
    })
    await prisma.enterprise.delete({ where: { id: enterpriseId } })
    expect(await prisma.job.count({ where: { enterpriseId } })).toBe(0)
    expect(await prisma.businessProject.count({ where: { enterpriseId } })).toBe(0)
    enterpriseId = ''
  })

  it('删除父组织时子组织 parentId 置空（SetNull）', async () => {
    const parent = await prisma.organization.create({
      data: { name: unique('DB父组织'), orgType: 'BRANCH', status: 'ACTIVE' },
    })
    parentOrgId = parent.id
    const child = await prisma.organization.create({
      data: {
        name: unique('DB子组织'),
        orgType: 'BRANCH',
        status: 'ACTIVE',
        parentId: parent.id,
      },
    })
    childOrgId = child.id
    await prisma.organization.delete({ where: { id: parent.id } })
    const updated = await prisma.organization.findUniqueOrThrow({ where: { id: child.id } })
    expect(updated.parentId).toBeNull()
    parentOrgId = ''
  })
})

describe('阶段六 · 枚举、非空与长度约束测试', () => {
  it('非法枚举值被数据库拒绝（22P02）', async () => {
    let error: { meta?: { code?: string } } | null = null
    try {
      await prisma.$executeRawUnsafe(
        'INSERT INTO audit_logs (id, module, action, result, created_at) VALUES ($1::uuid, $2, $3, $4::"AuditResult", NOW())',
        randomUUID(),
        'test',
        'test',
        'NOPE',
      )
    } catch (caught) {
      error = caught as { meta?: { code?: string } }
    }
    expect(error).not.toBeNull()
    expect(error?.meta?.code).toBe('22P02')
  })

  it('NOT NULL 字段缺失被数据库拒绝（23502）', async () => {
    let error: { meta?: { code?: string } } | null = null
    try {
      await prisma.$executeRawUnsafe(
        'INSERT INTO users (id, username, created_at, updated_at) VALUES ($1::uuid, $2, NOW(), NOW())',
        randomUUID(),
        unique('db_nonnull'),
      )
    } catch (caught) {
      error = caught as { meta?: { code?: string } }
    }
    expect(error).not.toBeNull()
    expect(error?.meta?.code).toBe('23502')
  })

  it('VARCHAR 长度超限被数据库拒绝（22001）', async () => {
    let error: { meta?: { code?: string } } | null = null
    try {
      await prisma.$executeRawUnsafe(
        'INSERT INTO users (id, username, password_hash, created_at, updated_at) VALUES ($1::uuid, $2, $3, NOW(), NOW())',
        randomUUID(),
        'x'.repeat(65),
        'hash',
      )
    } catch (caught) {
      error = caught as { meta?: { code?: string } }
    }
    expect(error).not.toBeNull()
    expect(error?.meta?.code).toBe('22001')
  })

  it('不存在的外键目标被数据库拒绝（23503）', async () => {
    let error: { meta?: { code?: string } } | null = null
    try {
      await prisma.$executeRawUnsafe(
        'INSERT INTO notifications (id, user_id, type, title, content, is_read, created_at) VALUES ($1::uuid, $2::uuid, $3::"NotificationType", $4, $5, false, NOW())',
        randomUUID(),
        randomUUID(),
        'SYSTEM',
        '外键测试',
        '外键测试',
      )
    } catch (caught) {
      error = caught as { meta?: { code?: string } }
    }
    expect(error).not.toBeNull()
    expect(error?.meta?.code).toBe('23503')
  })
})

describe('阶段六 · 软删除与事务一致性测试', () => {
  it('软删除后公开接口不可见，恢复后可见', async () => {
    const title = unique('软删除动态')
    const created = await request<{ id: string }>(
      'POST',
      '/community/posts',
      {
        title,
        content: `软删除测试-${title}`,
        status: 'PENDING',
        visibility: 'PUBLIC',
      },
      apiUser.token,
    )
    expect([200, 201]).toContain(created.status)
    const postId = created.data!.id
    createdPostIds.push(postId)
    await request('POST', `/admin/posts/${postId}/approve`, {}, adminToken)

    await prisma.post.update({ where: { id: postId }, data: { deletedAt: new Date() } })
    const hidden = await request('GET', `/community/posts/${postId}`)
    expect(hidden.status).toBe(404)

    await prisma.post.update({ where: { id: postId }, data: { deletedAt: null } })
    const restored = await request('GET', `/community/posts/${postId}`)
    expect(restored.status).toBe(200)
  })

  it('审核成功写入两条轨迹，失败不产生部分写入', async () => {
    const title = unique('事务一致性动态')
    const created = await request<{ id: string }>(
      'POST',
      '/community/posts',
      {
        title,
        content: `事务测试-${title}`,
        status: 'PENDING',
        visibility: 'PUBLIC',
      },
      apiUser.token,
    )
    const postId = created.data!.id
    createdPostIds.push(postId)

    const approved = await request('POST', `/admin/posts/${postId}/approve`, {}, adminToken)
    expect(approved.status).toBe(200)
    const repeated = await request('POST', `/admin/posts/${postId}/approve`, {}, adminToken)
    expect(repeated.status).toBe(400)

    expect(
      await prisma.reviewRecord.count({ where: { targetType: 'POST', targetId: postId } }),
    ).toBe(1)
    expect(
      await prisma.auditLog.count({
        where: { targetType: 'POST', targetId: postId, action: 'post:approve' },
      }),
    ).toBe(1)
  })
})
