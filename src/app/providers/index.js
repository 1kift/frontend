import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { createPinia } from 'pinia'
import { getRetryDelay } from '@/shared/lib/retry'

export function installProviders(app) {
  app.use(createPinia())

  const queryClient = new QueryClient({
    defaultOptions: {
      // 조회는 2번까지 다시 시도하고, 주문·결제 같은 변경 요청은 자동으로 다시 보내지 않는다 (AGENTS.md CRITICAL).
      queries: { retry: 2, retryDelay: getRetryDelay },
      mutations: { retry: 0 },
    },
  })
  app.use(VueQueryPlugin, { queryClient })
}
