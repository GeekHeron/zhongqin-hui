import { expect, test, type Page } from '@playwright/test'
import { ADMIN_PATHS, assertNoOverflow, loginAdmin, scanOverflow } from './helpers'

const BASE = 'http://localhost:5176'

test.describe('阶段六 · 后台移动端视口测试', () => {
  // 每个测试单独登录，避免项目间共享 cookie 导致状态污染
  async function loggedInPage(page: Page): Promise<void> {
    await loginAdmin(page, BASE)
    await expect(page.locator('nav[aria-label="后台面包屑"]')).toBeVisible()
  }

  test('后台登录页在窄屏无溢出且表单可用', async ({ page }) => {
    await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' })
    await expect(page.locator('input[placeholder="用户名或邮箱"]')).toBeVisible()
    await expect(page.locator('input[placeholder="请输入密码"]')).toBeVisible()
    await expect(page.getByRole('button', { name: '登录后台' })).toBeVisible()
    const viewport = page.viewportSize()!.width
    assertNoOverflow('/login', viewport, await scanOverflow(page))
  })

  test('真实登录后进入数据驾驶舱且无溢出', async ({ page }) => {
    await loggedInPage(page)
    const viewport = page.viewportSize()!.width
    assertNoOverflow('/', viewport, await scanOverflow(page))
  })

  for (const path of ADMIN_PATHS.slice(1)) {
    test(`${path} 无横向溢出`, async ({ page }) => {
      await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' })
      await loginAdmin(page, BASE)
      await page.goto(`${BASE}${path}`, { waitUntil: 'networkidle' })
      await expect(page.locator('nav[aria-label="后台面包屑"]')).toBeVisible()
      const viewport = page.viewportSize()!.width
      assertNoOverflow(path, viewport, await scanOverflow(page))
    })
  }

  test('移动端后台导航抽屉可打开并跳转模块', async ({ page }) => {
    const viewport = page.viewportSize()!.width
    await loggedInPage(page)
    if (viewport >= 768) {
      await expect(page.locator('aside.el-aside')).toBeVisible()
      return
    }
    await page.locator('button[aria-label="打开后台菜单"]').click()
    const drawer = page.getByRole('dialog', { name: '后台导航' })
    await expect(drawer).toBeVisible()
    await drawer.locator('a[href="/用户与权限-0-用户管理"]').click()
    // 浏览器会将中文路径编码为 percent-encoding，统一解码后再断言
    await expect
      .poll(async () => decodeURIComponent(new URL(page.url()).pathname), { timeout: 10000 })
      .toBe('/用户与权限-0-用户管理')
    // 抽屉关闭有过渡动画，等待其完全隐藏后再扫描，避免把动画中的位移误判为溢出
    await expect(drawer).toBeHidden()
    assertNoOverflow('用户管理(抽屉跳转后)', viewport, await scanOverflow(page))
  })

  test('宽表格在窄屏被限制在可滚动容器内，页面本身不溢出', async ({ page }) => {
    const viewport = page.viewportSize()!.width
    await loggedInPage(page)
    await page.goto(`${BASE}/用户与权限-0-用户管理`, { waitUntil: 'networkidle' })
    // Element Plus 表格外层为 .el-scrollbar__wrap，允许内部横向滚动
    const scrollWraps = page.locator('.el-scrollbar__wrap, .table-scroll')
    expect(await scrollWraps.count()).toBeGreaterThan(0)
    assertNoOverflow('用户管理(含宽表格)', viewport, await scanOverflow(page))
  })

  test('退出登录后可回到登录页', async ({ page }) => {
    await loggedInPage(page)
    await page.getByRole('button', { name: '退出' }).click()
    await expect(page).toHaveURL(/\/login$/)
  })
})
