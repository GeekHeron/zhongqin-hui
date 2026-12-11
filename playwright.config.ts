import { defineConfig, devices } from '@playwright/test'

/**
 * 阶段六移动端测试配置。
 * - 前台 5175 / 后台 5176，均通过 dev server 已有进程提供服务（reuseExistingServer）。
 * - 使用本机系统 Chrome（channel: chrome），避免额外下载浏览器二进制。
 * - 三组视口：375px、320px（验收硬指标）与 1280px（回归对照）。
 */
const WEB_URL = 'http://localhost:5175'
const ADMIN_URL = 'http://localhost:5176'

export default defineConfig({
  testDir: './tests/mobile',
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: WEB_URL,
    channel: 'chrome',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    locale: 'zh-CN',
  },
  projects: [
    {
      name: 'mobile-375',
      use: {
        ...devices['Desktop Chrome'],
        channel: 'chrome',
        viewport: { width: 375, height: 812 },
        isMobile: true,
        hasTouch: true,
      },
    },
    {
      name: 'mobile-320',
      use: {
        ...devices['Desktop Chrome'],
        channel: 'chrome',
        viewport: { width: 320, height: 720 },
        isMobile: true,
        hasTouch: true,
      },
    },
    {
      name: 'desktop-1280',
      use: {
        ...devices['Desktop Chrome'],
        channel: 'chrome',
        viewport: { width: 1280, height: 800 },
      },
    },
  ],
  expect: { timeout: 10000 },
  timeout: 60000,
})
