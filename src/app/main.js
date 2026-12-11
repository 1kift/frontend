import { createApp } from 'vue'
import '@/styles/main.css'
import { setAuthTokenProvider } from '@/shared/api/http'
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

// 로그인 기능(auth 파트) 전에 실제 백엔드를 확인하기 위한 임시 장치 (ADR-015, README "실제 백엔드로 확인하기").
// import.meta.env.DEV를 여기에 직접 써야 배포 빌드에서 빠진다. auth가 머지되면 지운다 (docs/FOUNDATION.md 8).
async function enableDevTools() {
  if (!import.meta.env.DEV) return
  if (!getEnv().apiMocking) {
    setAuthTokenProvider(() => sessionStorage.getItem('kift.dev.accessToken'))
  }
  const { devRoutes } = await import('./router/dev-routes')
  for (const route of devRoutes) router.addRoute(route)
}

await enableMocking()
await enableDevTools()

const app = createApp(App)
installProviders(app)
app.use(router)
app.mount('#app')
