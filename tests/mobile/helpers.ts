import type { Page } from '@playwright/test'

/** 前台/后台主要页面清单，与 04-UI设计规范 的主栏目对齐。 */
export const WEB_PATHS = [
  '/',
  '/community',
  '/surnames',
  '/genealogy',
  '/organizations',
  '/enterprises',
  '/charity',
  '/events',
  '/culture',
  '/login',
  '/register',
]

export const ADMIN_PATHS = [
  '/',
  '/用户与权限-0-用户管理',
  '/用户与权限-1-宗亲认证管理',
  '/用户与权限-2-角色管理',
  '/用户与权限-3-权限管理',
  '/宗亲体系-0-姓氏管理',
  '/宗亲体系-1-家族管理',
  '/宗亲体系-2-族谱管理',
  '/宗亲体系-3-支系管理',
  '/商务与公益-0-企业管理',
  '/活动与内容-0-活动管理',
  '/活动与内容-2-文章管理',
  '/活动与内容-4-Banner管理',
  '/社区运营-0-社区动态管理',
  '/社区运营-2-举报管理',
  '/系统-0-操作日志',
  '/系统-1-系统配置',
  '/系统-2-数据备份管理',
]

export interface OverflowReport {
  docScrollWidth: number
  innerWidth: number
  offenders: Array<{ tag: string; cls: string; left: number; right: number }>
}

/**
 * 在浏览器内执行元素级横向溢出扫描。
 * 根容器普遍设置 overflow-x-hidden，单看 documentElement.scrollWidth 会漏判被裁切的内容，
 * 因此逐个可见元素检查其 bounding rect 是否越界；处于 overflow-x:auto/scroll 容器内的元素视为合法滚动区，跳过。
 */
export async function scanOverflow(page: Page): Promise<OverflowReport> {
  return page.evaluate(() => {
    const vw = window.innerWidth
    const offenders: OverflowReport['offenders'] = []
    for (const el of Array.from(document.querySelectorAll('body *'))) {
      const cs = getComputedStyle(el)
      if (cs.display === 'none' || cs.visibility === 'hidden') continue
      const r = el.getBoundingClientRect()
      if (r.width === 0 && r.height === 0) continue
      let anc = el.parentElement
      let scrollable = false
      while (anc && anc !== document.body) {
        const acs = getComputedStyle(anc)
        if (acs.overflowX === 'auto' || acs.overflowX === 'scroll') {
          scrollable = true
          break
        }
        anc = anc.parentElement
      }
      if (scrollable) continue
      if (r.right > vw + 2 || r.left < -2) {
        offenders.push({
          tag: el.tagName,
          cls: String(el.className || '').slice(0, 60),
          left: Math.round(r.left),
          right: Math.round(r.right),
        })
      }
    }
    return {
      docScrollWidth: document.documentElement.scrollWidth,
      innerWidth: vw,
      offenders: offenders.slice(0, 10),
    }
  })
}

/** 断言页面无横向溢出，返回可读的错误信息。 */
export function assertNoOverflow(path: string, viewport: number, report: OverflowReport): void {
  const problems: string[] = []
  if (report.docScrollWidth > report.innerWidth + 1) {
    problems.push(`documentElement.scrollWidth=${report.docScrollWidth} > ${report.innerWidth}`)
  }
  if (report.offenders.length > 0) {
    problems.push(
      `越界元素(${report.offenders.length}): ${report.offenders
        .map((o) => `${o.tag}.${o.cls}[${o.left}..${o.right}]`)
        .join(', ')}`,
    )
  }
  if (problems.length > 0) {
    throw new Error(`[${viewport}px] ${path} 存在横向溢出：${problems.join('; ')}`)
  }
}

/** 通过真实 UI 登录后台，复用 HttpOnly Refresh Cookie。 */
export async function loginAdmin(page: Page, baseURL: string): Promise<void> {
  await page.goto(`${baseURL}/login`, { waitUntil: 'domcontentloaded' })
  const account = process.env.SEED_ADMIN_USERNAME || 'admin'
  const password = process.env.SEED_ADMIN_PASSWORD || 'DevOnly_StrongPass_2026'
  await page.locator('input[placeholder="用户名或邮箱"]').fill(account)
  await page.locator('input[placeholder="请输入密码"]').fill(password)
  await page.getByRole('button', { name: '登录后台' }).click()
  await page.waitForURL((url) => url.pathname === '/', { timeout: 20000 })
  await page.waitForLoadState('networkidle')
}
