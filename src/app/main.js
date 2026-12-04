import { createApp } from 'vue'
import '@/styles/main.css'
import { getEnv } from '@/shared/config/env'
import App from './App.vue'
import { installProviders } from './providers'
import { router } from './router'

async function enableMocking() {
  // import.meta.env.DEV를 여기에 직접 써야 빌드 결과물에서 가짜 응답 코드가 빠진다.
  if (!import.meta.env.DEV || !getEnv().apiMocking) return
  const { startMocking } = await import('@/mocks/browser')
  await startMocking()
}

await enableMocking()

const app = createApp(App)
installProviders(app)
app.use(router)
app.mount('#app')
