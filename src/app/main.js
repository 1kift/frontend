import { createApp } from 'vue'
import '@/styles/main.css'
import { installAuth } from '@/features/auth'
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

// 개발 모드에서만 여는 화면 (ADR-015). import.meta.env.DEV를 여기에 직접 써야 배포 빌드에서 빠진다.
async function enableDevRoutes() {
  if (!import.meta.env.DEV) return
  const { devRoutes } = await import('./router/dev-routes')
  for (const route of devRoutes) router.addRoute(route)
}

await enableMocking()
await enableDevRoutes()

const app = createApp(App)
installProviders(app)
// pinia 등록 뒤, 첫 화면으로 이동하기(app.use(router)) 전에 불러야 첫 화면에도 로그인 가드가 걸린다.
installAuth({ router })
app.use(router)
app.mount('#app')
