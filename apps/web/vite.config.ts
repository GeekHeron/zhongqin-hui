import { fileURLToPath, URL } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

const port = Number(process.env.WEB_PORT ?? 5175)

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@zqh/api-client': fileURLToPath(
        new URL('../../packages/api-client/src/index.ts', import.meta.url),
      ),
      '@zqh/shared-types': fileURLToPath(
        new URL('../../packages/shared-types/src/index.ts', import.meta.url),
      ),
      '@zqh/shared-utils': fileURLToPath(
        new URL('../../packages/shared-utils/src/index.ts', import.meta.url),
      ),
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port,
    strictPort: false,
    proxy: {
      '/api': {
        target: `http://localhost:${process.env.APP_PORT ?? 3000}`,
        changeOrigin: true,
      },
      '/uploads': {
        target: `http://localhost:${process.env.APP_PORT ?? 3000}`,
        changeOrigin: true,
      },
    },
  },
})
