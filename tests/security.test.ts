import { readFile, unlink } from 'node:fs/promises'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  BASE,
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
let lockUser: TestUser
let phoneUser: { id: string; username: string } | null = null
const createdFileIds: string[] = []
const createdFilePaths: string[] = []

beforeAll(async () => {
  await ensureApiHealthy()
  adminToken = await loginAdmin()
  user = await createUser('security')
  lockUser = await createUser('security_lock')
})

afterAll(async () => {
  await prisma.fileAsset.deleteMany({ where: { id: { in: createdFileIds } } })
  for (const path of createdFilePaths) {
    try {
      await unlink(path)
    } catch {
      // 文件已不存在
    }
  }
  await deleteUser(user.id)
  await deleteUser(lockUser.id)
  if (phoneUser) await deleteUser(phoneUser.id)
  await prisma.$disconnect()
})

describe('阶段六 · 认证与令牌安全测试', () => {
  it('篡改的 JWT 被拒绝', async () => {
    const token = `${user.token.slice(0, -2)}XX`
    const result = await request('GET', '/auth/me', undefined, token)
    expect([401, 403]).toContain(result.status)
  })

  it('伪造的 JWT 被拒绝', async () => {
    const result = await request(
      'GET',
      '/auth/me',
      undefined,
      'eyJhbGciOiJIUzI1NiJ9.fake.signature',
    )
    expect([401, 403]).toContain(result.status)
  })

  it('刷新令牌不能当作访问令牌使用', async () => {
    const login = await request('POST', '/auth/login', {
      account: user.username,
      password: user.password,
    })
    const refreshToken = (login.body as { data?: { refreshToken?: string } }).data?.refreshToken
    expect(refreshToken).toBeTruthy()
    const result = await request('GET', '/auth/me', undefined, refreshToken)
    expect([401, 403]).toContain(result.status)
  })

  it('刷新令牌 Cookie 使用 HttpOnly + SameSite，并限制路径', async () => {
    const login = await request('POST', '/auth/login', {
      account: user.username,
      password: user.password,
    })
    const cookie = login.headers.get('set-cookie') ?? ''
    expect(cookie).toContain('HttpOnly')
    expect(cookie).toContain('SameSite=Lax')
    expect(cookie).toContain('Path=/api/v1/auth')
    expect(cookie).not.toContain('SameSite=None')
  })

  it('缺少 Cookie 时刷新被拒绝', async () => {
    const result = await request('POST', '/auth/refresh', {})
    expect([401, 403]).toContain(result.status)
  })

  it('携带合法 Cookie 可刷新，登出会清除 Cookie', async () => {
    const login = await fetch(`${BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ account: user.username, password: user.password }),
    })
    const cookie = login.headers.get('set-cookie')?.split(';')[0] ?? ''
    expect(cookie).toContain('zqh_refresh=')

    const refreshed = await fetch(`${BASE}/auth/refresh`, {
      method: 'POST',
      headers: { Cookie: cookie, 'Content-Type': 'application/json' },
      body: '{}',
    })
    expect(refreshed.status).toBe(200)

    const loggedOut = await fetch(`${BASE}/auth/logout`, {
      method: 'POST',
      headers: { Cookie: cookie, 'Content-Type': 'application/json' },
      body: '{}',
    })
    expect(loggedOut.status).toBe(200)
    const cleared = loggedOut.headers.get('set-cookie') ?? ''
    expect(cleared.includes('Max-Age=0') || cleared.includes('Expires=Thu, 01 Jan 1970')).toBe(true)
  })

  it('连续登录失败后账号被临时锁定', async () => {
    for (let i = 0; i < 5; i += 1) {
      const failed = await request('POST', '/auth/login', {
        account: lockUser.username,
        password: 'WrongPassword2026!',
      })
      expect([400, 401]).toContain(failed.status)
    }
    const correct = await request('POST', '/auth/login', {
      account: lockUser.username,
      password: lockUser.password,
    })
    expect([400, 401]).toContain(correct.status)
    const dbUser = await prisma.user.findUniqueOrThrow({
      where: { id: lockUser.id },
      select: { lockedUntil: true, failedLoginAttempts: true },
    })
    expect(dbUser.failedLoginAttempts).toBeGreaterThanOrEqual(5)
    expect(dbUser.lockedUntil).not.toBeNull()

    // 解锁后恢复登录，避免影响后续测试
    await prisma.user.update({
      where: { id: lockUser.id },
      data: { lockedUntil: null, failedLoginAttempts: 0 },
    })
  })
})

describe('阶段六 · 注入与输入安全测试', () => {
  it('SQL 注入载荷不会导致 500 或数据库异常', async () => {
    const payloads = ["' OR 1=1--", "'; DROP TABLE users;--", '1 UNION SELECT * FROM users']
    for (const payload of payloads) {
      const result = await request('GET', `/surnames?keyword=${encodeURIComponent(payload)}`)
      expect([200, 400]).toContain(result.status)
    }
    expect(await prisma.surname.count()).toBeGreaterThan(0)
  })

  it('XSS 载荷以 JSON 纯文本返回，不返回 HTML 执行内容', async () => {
    const payload = '<script>alert(1)</script>'
    const created = await request<{ id: string }>(
      'POST',
      '/community/posts',
      {
        title: 'XSS 安全测试',
        content: payload,
        status: 'PUBLISHED',
        visibility: 'PUBLIC',
      },
      user.token,
    )
    expect([200, 201]).toContain(created.status)
    const detail = await fetch(`${BASE}/community/posts/${created.data!.id}`)
    expect(detail.headers.get('content-type')).toContain('application/json')
    const body = (await detail.json()) as { data?: { content?: string } }
    expect(body.data?.content).toBe(payload)

    await prisma.like.deleteMany({ where: { targetType: 'POST', targetId: created.data!.id } })
    await prisma.post.delete({ where: { id: created.data!.id } })
  })

  it('非法 UUID 参数被拒绝', async () => {
    const result = await request('GET', '/admin/users/not-a-uuid', undefined, adminToken)
    expect([400, 404]).toContain(result.status)
  })

  it('备份下载路径穿越被拒绝', async () => {
    const result = await fetch(`${BASE}/admin/backups/%2e%2e%2f%2e%2e%2fetc%2fpasswd/download`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    })
    expect([400, 404]).toContain(result.status)
    const text = await result.text()
    expect(text).not.toContain('root:x:')
  })

  it('Helmet 安全响应头存在', async () => {
    const result = await fetch(`${BASE}/health`)
    expect(result.headers.get('x-content-type-options')).toBe('nosniff')
    expect(result.headers.get('x-frame-options')).toBeTruthy()
  })
})

describe('阶段六 · 文件上传安全测试', () => {
  async function upload(
    body: FormData,
    token?: string,
  ): Promise<{ status: number; body: { data?: { id: string; url: string }; message?: string } }> {
    const headers: Record<string, string> = {}
    if (token) headers.Authorization = `Bearer ${token}`
    const response = await fetch(`${BASE}/files/upload`, { method: 'POST', headers, body })
    return { status: response.status, body: (await response.json()) as never }
  }

  it('未登录上传被拒绝', async () => {
    const form = new FormData()
    form.append('file', new Blob(['x'], { type: 'image/png' }), 'x.png')
    const result = await upload(form)
    expect([401, 403]).toContain(result.status)
  })

  it('非图片 MIME 上传被拒绝', async () => {
    const form = new FormData()
    form.append('file', new Blob(['malicious'], { type: 'text/plain' }), 'evil.png')
    const result = await upload(form, adminToken)
    expect(result.status).toBe(400)
  })

  it('超过 5MB 的文件上传被拒绝', async () => {
    const form = new FormData()
    form.append(
      'file',
      new Blob([new Uint8Array(6 * 1024 * 1024)], { type: 'image/png' }),
      'big.png',
    )
    const result = await upload(form, adminToken)
    expect(result.status).toBe(400)
  })

  it('合法图片可上传且文件真实落盘', async () => {
    const form = new FormData()
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8AAAwAB/AF+gAAAAABJRU5ErkJggg==',
      'base64',
    )
    form.append('file', new Blob([png], { type: 'image/png' }), 'ok.png')
    const result = await upload(form, adminToken)
    expect([200, 201]).toContain(result.status)
    expect(result.body.data?.id).toBeTruthy()
    createdFileIds.push(result.body.data!.id)

    const asset = await prisma.fileAsset.findUniqueOrThrow({
      where: { id: result.body.data!.id },
      select: { storedKey: true },
    })
    const filePath = join(process.cwd(), 'apps/server/uploads', asset.storedKey)
    createdFilePaths.push(filePath)
    const stored = await readFile(filePath)
    expect(stored.length).toBe(png.length)
  })
})

describe('阶段六 · 敏感信息保护测试', () => {
  it('密码不出现在用户资料响应中，数据库仅存 bcrypt 哈希', async () => {
    const profile = await request<Record<string, unknown>>('GET', '/auth/me', undefined, user.token)
    expect(profile.status).toBe(200)
    expect(JSON.stringify(profile.data ?? {})).not.toContain('passwordHash')
    const dbUser = await prisma.user.findUniqueOrThrow({
      where: { id: user.id },
      select: { passwordHash: true },
    })
    expect(dbUser.passwordHash).not.toBe(user.password)
    expect(dbUser.passwordHash.startsWith('$2')).toBe(true)
  })

  it('手机号加密哈希存储，不明文入库', async () => {
    const phone = `139${Date.now().toString().slice(-8)}`
    const username = unique('security_phone')
    const registered = await request('POST', '/auth/register', {
      username,
      password: 'VerifyPass2026!',
      phone,
    })
    expect([200, 201]).toContain(registered.status)
    const created = await prisma.user.findUniqueOrThrow({
      where: { username },
      select: { id: true },
    })
    phoneUser = created
    const dbUser = await prisma.user.findUniqueOrThrow({
      where: { id: created.id },
      select: { phone: true, phoneHash: true },
    })
    expect(dbUser.phone).not.toBe(phone)
    expect(dbUser.phoneHash).not.toBeNull()
  })

  it('实名与身份证不以明文入库', async () => {
    const surname = await prisma.surname.findFirstOrThrow({ select: { id: true } })
    const realName = '敏感受测人'
    const idCard = '110101199001011234'
    const applied = await request(
      'POST',
      '/member-verifications',
      {
        realName,
        surnameId: surname.id,
        idCard,
      },
      user.token,
    )
    expect([200, 201]).toContain(applied.status)
    const record = await prisma.memberVerification.findFirstOrThrow({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
      select: { realName: true, idCardHash: true },
    })
    expect(record.realName).not.toBe(realName)
    expect(record.realName?.startsWith('enc:')).toBe(true)
    expect(record.idCardHash).not.toBe(idCard)
  })
})
