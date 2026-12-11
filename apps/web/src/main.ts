import { createPinia } from 'pinia'
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'
import { createApp } from 'vue'
import { configureAuth } from '@zqh/api-client'
import App from './App.vue'
import { router } from './router'
import { useAuthStore } from './stores/auth'
import './styles/main.css'

const app = createApp(App)
const pinia = createPinia()
app.use(pinia)

// 在挂载前绑定认证处理器，确保首次请求的 Token 注入与 401 刷新生效
const auth = useAuthStore(pinia)
configureAuth({
  getAccessToken: () => auth.getAccessToken(),
  refreshAccessToken: () => auth.refresh(),
  onUnauthorized: () => auth.handleUnauthorized(),
})

// 用户中心等受保护页面：未登录时跳转登录页并携带 redirect
router.beforeEach((to) => {
  if (to.meta.public || to.path === '/') return true
  if (to.path === '/member' && !auth.isLoggedIn) {
    return { path: '/login', query: { redirect: to.fullPath } }
  }
  return true
})

app.use(router).use(ElementPlus).mount('#app')
