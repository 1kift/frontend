// @vitest-environment jsdom
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { mount } from '@vue/test-utils'
import { http, HttpResponse } from 'msw'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { server } from '@/mocks/server'
import { setAuthTokenProvider, setUnauthorizedHandler } from '@/shared/api/http'
import { serverNow } from '@/shared/lib/server-time'
import { login } from '../api/auth.api'
import { useMeQuery, useQuietMeQuery } from '../api/auth.queries'
import { getAccessToken, useAuthStore } from '../model/auth.store'
import { useAuth } from './useAuth'

let wrapper
function setup(useQueries = () => ({ me: useMeQuery() })) {
  let result
  const pinia = createPinia()
  setActivePinia(pinia)
  setAuthTokenProvider(getAccessToken)
  wrapper = mount(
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

beforeEach(() => localStorage.clear())
afterEach(() => {
  wrapper.unmount()
  vi.useRealTimers()
  setAuthTokenProvider(() => null)
  setUnauthorizedHandler(() => {})
})

describe('useAuth, useMeQuery', () => {
  it('로그인 상태가 그대로여도 계정을 바꾸거나 만료되면 조회 세션을 바꾼다', () => {
    const { auth } = setup(() => ({}))
    const store = useAuthStore()
    store.setAccessToken('first')
    const first = auth.session?.value
    expect(first).toEqual(expect.any(Number))
    store.setAccessToken('second')
    const second = auth.session.value
    expect(second).not.toBe(first)
    store.expire()
    expect(auth.session.value).not.toBe(second)
  })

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

  it('로그인이 만료되면(401) 로그인 화면으로 보내지 않고 로그아웃 상태로 바꾼다', async () => {
    const onUnauthorized = vi.fn()
    setUnauthorizedHandler(onUnauthorized)
    localStorage.setItem('kift.accessToken', 'expired')
    const { auth } = setup(() => ({ me: useQuietMeQuery() }))
    expect([auth.isLoggedIn.value, auth.loginExpired.value]).toEqual([true, false])
    await vi.waitFor(() => expect(auth.isLoggedIn.value).toBe(false))
    expect(auth.loginExpired.value).toBe(true)
    expect(getAccessToken()).toBeNull()
    expect(onUnauthorized).not.toHaveBeenCalled()
  })

  it('가만히 있어도 토큰의 만료 시각이 지나면 서버에 물어보고 로그아웃 상태로 바꾼다', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    let expired = false
    const getMe = vi.fn(() =>
      expired
        ? HttpResponse.json({ success: false, error: { code: 'TOKEN_EXPIRED', message: '' } }, { status: 401 })
        : HttpResponse.json({ success: true, data: { email: 'a@b.co', name: '', nickname: '', phone: '', role: 'USER' } }),
    )
    server.use(http.get('*/api/v1/users/me', getMe))
    localStorage.setItem('kift.accessToken', `header.${btoa(JSON.stringify({ exp: serverNow() / 1000 + 600 }))}.sign`)
    const { auth, me } = setup(() => ({ me: useQuietMeQuery() }))
    await vi.waitFor(() => expect(me.isSuccess.value).toBe(true))
    vi.advanceTimersByTime(590_000)
    expect(getMe).toHaveBeenCalledOnce()

    expired = true
    vi.advanceTimersByTime(15_000)
    await vi.waitFor(() => expect(auth.loginExpired.value).toBe(true))
    expect(getMe).toHaveBeenCalledTimes(2)
  })

  it('서버 오류로 확인하지 못한 것은 만료가 아니다', async () => {
    server.use(http.get('*/api/v1/users/me', () => new HttpResponse(null, { status: 503 })))
    localStorage.setItem('kift.accessToken', 'tok')
    const { auth, me } = setup(() => ({ me: useQuietMeQuery() }))
    await vi.waitFor(() => expect(me.failureCount.value).toBe(1))
    expect(auth.isLoggedIn.value).toBe(true)
  })

  it('다시 로그인하거나 로그아웃하면 만료 표시를 지운다', () => {
    const { auth } = setup()
    const store = useAuthStore()
    store.expire()
    expect(auth.loginExpired.value).toBe(true)
    store.setAccessToken('tok')
    expect(auth.loginExpired.value).toBe(false)
    store.expire()
    auth.logout()
    expect(auth.loginExpired.value).toBe(false)
  })
})
