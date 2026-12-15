// @vitest-environment jsdom
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setAuthTokenProvider } from '@/shared/api/http'
import { login } from '../api/auth.api'
import { useMeQuery } from '../api/auth.queries'
import { getAccessToken, useAuthStore } from '../model/auth.store'
import { useAuth } from './useAuth'

function setup() {
  let result
  const pinia = createPinia()
  setActivePinia(pinia)
  setAuthTokenProvider(getAccessToken)
  mount(
    {
      setup() {
        result = { auth: useAuth(), me: useMeQuery() }
        return () => null
      },
    },
    { global: { plugins: [pinia, [VueQueryPlugin, { queryClient: new QueryClient() }]] } },
  )
  return result
}

beforeEach(() => sessionStorage.clear())
afterEach(() => setAuthTokenProvider(() => null))

describe('useAuth, useMeQuery', () => {
  it('로그인하기 전에는 내 정보를 부르지 않는다', () => {
    const { auth, me } = setup()
    expect(auth.isLoggedIn.value).toBe(false)
    expect(me.fetchStatus.value).toBe('idle')
  })

  it('로그인하면 내 정보를 받고, 로그아웃하면 이전 사람의 정보가 남지 않는다', async () => {
    const { auth, me } = setup()
    const { accessToken } = await login({ email: 'user1@gmail.com', password: 'asdf1234' })
    useAuthStore().setAccessToken(accessToken)
    await vi.waitFor(() => expect(me.data.value?.email).toBe('user1@gmail.com'))
    expect(auth.isLoggedIn.value).toBe(true)

    auth.logout()
    expect(auth.isLoggedIn.value).toBe(false)
    await vi.waitFor(() => expect(me.data.value).toBeUndefined())
  })
})
