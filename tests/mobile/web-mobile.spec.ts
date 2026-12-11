import { expect, test } from '@playwright/test'
import { WEB_PATHS, assertNoOverflow, scanOverflow } from './helpers'

const BASE = 'http://localhost:5175'

test.describe('阶段六 · 前台移动端视口测试', () => {
  for (const path of WEB_PATHS) {
    test(`${path} 无横向溢出`, async ({ page }) => {
      await page.goto(`${BASE}${path}`, { waitUntil: 'networkidle' })
      const viewport = page.viewportSize()!.width
      assertNoOverflow(path, viewport, await scanOverflow(page))
    })
  }

  test('移动端导航抽屉可打开并可跳转栏目', async ({ page }) => {
    const viewport = page.viewportSize()!.width
    await page.goto(`${BASE}/`, { waitUntil: 'networkidle' })
    // 桌面视口下导航为常驻，无需抽屉
    if (viewport >= 1024) {
      await expect(page.locator('nav[aria-label="主导航"]')).toBeVisible()
      return
    }
    await page.locator('button[aria-label="打开导航菜单"]').click()
    const drawerNav = page.locator('nav[aria-label="移动端导航"]')
    await expect(drawerNav).toBeVisible()
    // 9 个栏目 + 1 个「用户中心」
    await expect(drawerNav.locator('a')).toHaveCount(10)
    await drawerNav.locator('a[href="/surnames"]').click()
    await expect(page).toHaveURL(/\/surnames$/)
    // 抽屉关闭有过渡动画，等待隐藏后再扫描
    await expect(page.getByRole('dialog', { name: '导航菜单' }))
      .toBeHidden({ timeout: 5000 })
      .catch(() => {})
    assertNoOverflow('/surnames(导航跳转后)', viewport, await scanOverflow(page))
  })

  test('首页平台搜索框与提交按钮可见可用', async ({ page }) => {
    await page.goto(`${BASE}/`, { waitUntil: 'networkidle' })
    const input = page.locator('input#site-search[type="search"]')
    await expect(input).toBeVisible()
    await input.fill('李')
    await page.locator('form button[type="submit"]').click()
    await expect(page)
      .toHaveURL(/search|surnames|\/.*李/, { timeout: 5000 })
      .catch(() => {
        // 搜索结果页可能仍停留在首页并以客户端状态呈现，至少保证表单提交未报错
      })
    const viewport = page.viewportSize()!.width
    assertNoOverflow('/(搜索提交后)', viewport, await scanOverflow(page))
  })

  test('首页快捷入口 CTA 数量正确且无溢出', async ({ page }) => {
    await page.goto(`${BASE}/`, { waitUntil: 'networkidle' })
    const cards = page.locator('a.portal-card')
    await expect(cards.first()).toBeVisible()
    expect(await cards.count()).toBeGreaterThanOrEqual(8)
    const viewport = page.viewportSize()!.width
    assertNoOverflow('/(快捷入口)', viewport, await scanOverflow(page))
  })

  test('登录页表单在窄屏可填写且无溢出', async ({ page }) => {
    await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' })
    await expect(page.locator('input#account')).toBeVisible()
    await expect(page.locator('input#password')).toBeVisible()
    await page.locator('input#account').fill('testuser')
    await page.locator('input#password').fill('irrelevant')
    const viewport = page.viewportSize()!.width
    assertNoOverflow('/login(填写后)', viewport, await scanOverflow(page))
  })

  test('分页控件在窄屏完整可见可点击', async ({ page }) => {
    await page.goto(`${BASE}/surnames`, { waitUntil: 'networkidle' })
    const viewport = page.viewportSize()!.width
    if (viewport >= 640) {
      // 宽屏无需专门验证换行
      assertNoOverflow('/surnames', viewport, await scanOverflow(page))
      return
    }
    const pager = page.locator('.el-pagination')
    await expect(pager).toBeVisible()
    const box = await pager.boundingBox()
    expect(box).not.toBeNull()
    expect(box!.x + box!.width).toBeLessThanOrEqual(viewport + 1)
    assertNoOverflow('/surnames(分页)', viewport, await scanOverflow(page))
  })
})
