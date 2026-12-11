import { createPinia } from 'pinia'
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'
import { createApp } from 'vue'
import { configureAuth } from '@zqh/api-client'
import App from './App.vue'
import { router } from './router'
import { useAdminAuthStore } from './stores/auth'
import './styles/main.css'

const app = createApp(App)
const pinia = createPinia()
app.use(pinia)

const auth = useAdminAuthStore(pinia)
configureAuth({
  getAccessToken: () => auth.getAccessToken(),
  refreshAccessToken: () => auth.refresh(),
  onUnauthorized: () => auth.handleUnauthorized(),
})

router.beforeEach(async (to) => {
  if (to.meta.public) return true
  await auth.init()
  if (!auth.isLoggedIn) {
    return { path: '/login', query: { redirect: to.fullPath } }
  }
  return true
})

app.use(router).use(ElementPlus).mount('#app')
