// @vitest-environment jsdom
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setAuthTokenProvider, setUnauthorizedHandler } from '@/shared/api/http'
import { login } from '../api/auth.api'
import { useMeQuery, useQuietMeQuery } from '../api/auth.queries'
import { getAccessToken, useAuthStore } from '../model/auth.store'
import { useAuth } from './useAuth'

function setup(useQueries = () => ({ me: useMeQuery() })) {
  let result
  const pinia = createPinia()
  setActivePinia(pinia)
  setAuthTokenProvider(getAccessToken)
  mount(
    {
      setup() {
        result = { auth: useAuth(), ...useQueries() }
        return () => null
      },
    },
    { global: { plugins: [pinia, [VueQueryPlugin, { queryClient: new QueryClient() }]] } },
  )
  return result
}

beforeEach(() => sessionStorage.clear())
afterEach(() => {
  setAuthTokenProvider(() => null)
  setUnauthorizedHandler(() => {})
})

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

describe('useQuietMeQuery', () => {
  it('로그인한 회원의 내 정보를 준다', async () => {
    const { accessToken } = await login({ email: 'user1@gmail.com', password: 'asdf1234' })
    const { me } = setup(() => ({ me: useQuietMeQuery() }))
    expect(me.fetchStatus.value).toBe('idle')
    useAuthStore().setAccessToken(accessToken)
    await vi.waitFor(() => expect(me.data.value?.role).toBe('USER'))
  })

  it('로그인이 만료돼도(401) 로그인 화면으로 보내지 않는다', async () => {
    const onUnauthorized = vi.fn()
    setUnauthorizedHandler(onUnauthorized)
    sessionStorage.setItem('kift.accessToken', 'expired')
    const { auth, me } = setup(() => ({ me: useQuietMeQuery() }))
    await vi.waitFor(() => expect(me.isError.value).toBe(true))
    expect(onUnauthorized).not.toHaveBeenCalled()
    expect(auth.isLoggedIn.value).toBe(true)
  })

  it('useMeQuery와 한 화면에 있어도 useMeQuery의 401 처리는 그대로 한다', async () => {
    const onUnauthorized = vi.fn()
    setUnauthorizedHandler(onUnauthorized)
    sessionStorage.setItem('kift.accessToken', 'expired')
    // 헤더(조용한 조회)가 먼저, 관리자 화면(원래 조회)이 나중에 부르는 순서
    const { quiet, me } = setup(() => ({ quiet: useQuietMeQuery(), me: useMeQuery() }))
    await vi.waitFor(() => expect([quiet.isError.value, me.isError.value]).toEqual([true, true]))
    expect(onUnauthorized).toHaveBeenCalledOnce()
  })
})
