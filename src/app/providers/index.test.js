// @vitest-environment jsdom
import { useQueryClient } from '@tanstack/vue-query'
import { describe, expect, it } from 'vitest'
import { createApp } from 'vue'
import { getRetryDelay } from '@/shared/lib/retry'
import { installProviders } from './index'

describe('installProviders', () => {
  it('조회만 간격을 흩어 다시 시도하고, 변경 요청은 자동으로 다시 보내지 않는다', () => {
    const app = createApp({})
    installProviders(app)
    const { queries, mutations } = app.runWithContext(() => useQueryClient()).getDefaultOptions()

    expect(queries).toMatchObject({ retry: 2, retryDelay: getRetryDelay })
    expect(mutations.retry).toBe(0)
  })
})
