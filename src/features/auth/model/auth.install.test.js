// @vitest-environment jsdom
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { http, HttpResponse } from 'msw'
import { createPinia, getActivePinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { z } from 'zod'
import { server } from '@/mocks/server'
import { request, setAuthTokenProvider, setUnauthorizedHandler } from '@/shared/api/http'
import { useAuth } from '../composables/useAuth'
import { useMeQuery, useQuietMeQuery } from '../api/auth.queries'
import { installAuth } from './auth.install'
import { useAuthStore } from './auth.store'

const page = { template: '<div />' }
vi.mock('@/shared/lib/retry', () => ({ getRetryDelay: () => 0 }))

async function setup(path) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'event-list', component: page },
      { path: '/login', name: 'login', component: page },
      { path: '/checkout/1', name: 'checkout', component: page, meta: { requiresAuth: true, logoOnly: true } },
      { path: '/me/products', name: 'my-products', component: page, meta: { requiresAuth: true } },
    ],
  })
  installAuth({ router })
  await router.push(path)
  return router
}

function respond401(code) {
  server.use(
    http.get('*/api/v1/things', () =>
      HttpResponse.json({ success: false, error: { code, message: '' } }, { status: 401 }),
    ),
  )
}

beforeEach(() => {
  localStorage.clear()
  setActivePinia(createPinia())
})
afterEach(() => {
  setAuthTokenProvider(() => null)
  setUnauthorizedHandler(() => {})
})

describe('installAuth', () => {
  describe('리프레시 토큰 교체', () => {
    const first = { accessToken: 'old', refreshToken: 'r1' }
    const next = { accessToken: 'new', refreshToken: 'r2' }
    const get = (options) => request('/api/v1/things', z.number(), options)
    const ok = (data) => HttpResponse.json({ success: true, data })
    const reject = (code) => HttpResponse.json({ success: false, error: { code, message: '' } }, { status: 401 })
    function mockRefresh(handler) {
      const refresh = vi.fn(handler)
      server.use(
        http.post('*/api/v1/auth/reissue', refresh),
        http.get('*/api/v1/things', ({ request }) =>
          request.headers.get('authorization') === 'Bearer new' ? ok(42) : reject('TOKEN_EXPIRED')),
      )
      return refresh
    }

    beforeEach(() => useAuthStore().setTokens(first))

    it('동시 조회와 늦은 만료 응답이 한 번의 재발급을 공유하고 최신 토큰으로 로그아웃한다', async () => {
      const router = await setup('/me/products')
      const store = useAuthStore()
      const { session } = store
      const seen = []
      const refresh = mockRefresh(async ({ request }) => {
        seen.push([request.headers.get('authorization'), await request.json()])
        return ok(next)
      })
      const revoked = []
      server.use(http.post('*/api/v1/auth/logout', async ({ request }) => {
        revoked.push([request.headers.get('authorization'), await request.json()])
        return new HttpResponse(null, { status: 503 })
      }))
      await expect(Promise.all([get(), get({ handleUnauthorized: false }), get()])).resolves.toEqual([42, 42, 42])
      expect(refresh).toHaveBeenCalledOnce()
      expect(seen).toEqual([[null, { refreshToken: 'r1' }]])
      expect(store).toMatchObject({ ...next, session })
      expect(router.currentRoute.value.name).toBe('my-products')
      useAuth().logout()
      expect(store).toMatchObject({ accessToken: null, refreshToken: null, loginExpired: false })
      await vi.waitFor(() => expect(revoked).toEqual([[null, { refreshToken: 'r2' }]]))
    })

    it('재발급 거부는 반복하지 않고 돌아올 주소를 보존한다', async () => {
      const router = await setup('/me/products?page=2')
      const refresh = mockRefresh(() => reject('INVALID_REFRESH_TOKEN'))
      await expect(get()).rejects.toMatchObject({ status: 401, code: 'INVALID_REFRESH_TOKEN' })
      await flushPromises()
      expect(refresh).toHaveBeenCalledOnce()
      expect(useAuthStore().isLoggedIn).toBe(false)
      expect(router.currentRoute.value).toMatchObject({ name: 'login', query: { redirect: '/me/products?page=2' } })
    })

    it('공개 화면에서 조용한 내 정보 조회가 갱신에 성공하면 로그인과 현재 화면을 유지한다', async () => {
      const router = await setup('/')
      const refresh = mockRefresh(() => ok(next))
      const user = { email: 'a@b.co', name: '이름', nickname: '회원', phone: '01000000000', role: 'USER' }
      server.use(http.get('*/api/v1/users/me', ({ request }) =>
        request.headers.get('authorization') === 'Bearer new' ? ok(user) : reject('TOKEN_EXPIRED')))
      const wrapper = mount({
        setup() {
          const me = useQuietMeQuery()
          return () => me.data.value?.nickname
        },
      }, { global: { plugins: [getActivePinia(), [VueQueryPlugin, { queryClient: new QueryClient() }]] } })
      try {
        await vi.waitFor(() => expect(wrapper.text()).toBe('회원'))
        expect(refresh).toHaveBeenCalledOnce()
        expect(useAuthStore()).toMatchObject({ ...next, loginExpired: false })
        expect(router.currentRoute.value.name).toBe('event-list')
      } finally {
        wrapper.unmount()
      }
    })

    it('저장소 이벤트가 도착하기 전에 로그아웃해도 다른 탭이 교체한 최신 토큰을 회수한다', async () => {
      const pinia = getActivePinia()
      const auth = useAuth()
      const other = useAuthStore(createPinia())
      other.rotateTokens(next)
      setActivePinia(pinia)
      const revoked = []
      server.use(http.post('*/api/v1/auth/logout', async ({ request }) => {
        revoked.push(await request.json())
        return ok()
      }))
      auth.logout()
      await vi.waitFor(() => expect(revoked).toEqual([{ refreshToken: 'r2' }]))
    })

    it('이전 리프레시 토큰의 거부 응답이 늦게 와도 다른 탭에서 교체한 토큰은 유지한다', async () => {
      const pinia = getActivePinia()
      const other = useAuthStore(createPinia())
      setActivePinia(pinia)
      const router = await setup('/me/products')
      mockRefresh(() => {
        other.rotateTokens(next)
        return reject('INVALID_REFRESH_TOKEN')
      })
      await expect(get()).resolves.toBe(42)
      expect(useAuthStore()).toMatchObject(next)
      expect(router.currentRoute.value.name).toBe('my-products')
    })

    it('일시적인 재발급 실패에는 토큰을 유지하고 다음 조회에서 다시 갱신한다', async () => {
      const router = await setup('/me/products')
      const refresh = mockRefresh(() => ok(next))
      refresh.mockImplementationOnce(() => HttpResponse.error())
      await expect(get()).rejects.toMatchObject({ status: 0, code: 'NETWORK_ERROR' })
      expect(useAuthStore()).toMatchObject(first)
      expect(router.currentRoute.value.name).toBe('my-products')
      await expect(get()).resolves.toBe(42)
    })

    it.each(['logout', 'login'])('재발급을 기다리다가 %s하면 이전 로그인으로 돌아가지 않는다', async (action) => {
      await setup('/')
      const { promise, resolve } = Promise.withResolvers()
      const refresh = mockRefresh(() => promise)
      const result = get()
      await vi.waitFor(() => expect(refresh).toHaveBeenCalledOnce())
      const store = useAuthStore()
      if (action === 'logout') useAuth().logout()
      else store.setTokens({ accessToken: 'other', refreshToken: 'other-refresh' })
      resolve(ok(next))
      await expect(result).rejects.toBeDefined()
      expect(store.accessToken).toBe(action === 'logout' ? null : 'other')
    })

    it('다른 탭이 먼저 교체했다면 잠금 안에서 최신 쌍을 읽고 두 번째 재발급을 생략한다', async () => {
      const pinia = getActivePinia()
      const other = useAuthStore(createPinia())
      setActivePinia(pinia)
      const lock = vi.fn((name, work) => {
        other.rotateTokens(next)
        return work()
      })
      vi.stubGlobal('navigator', { locks: { request: lock } })
      try {
        await setup('/')
        const refresh = mockRefresh(() => reject('INVALID_REFRESH_TOKEN'))
        await expect(get()).resolves.toBe(42)
        expect(lock).toHaveBeenCalledOnce()
        expect(refresh).not.toHaveBeenCalled()
      } finally {
        vi.unstubAllGlobals()
      }
    })

    it('이미 만료된 토큰으로 결제 확인을 시작하면 전송 전에 교체한다', async () => {
      useAuthStore().setTokens({ ...first, accessToken: 'header.' + btoa('{"exp":1}') + '.sig' })
      await setup('/checkout/1')
      const refresh = mockRefresh(() => ok(next))
      const headers = []
      server.use(http.post('*/api/v1/payments/complete', ({ request }) => {
        headers.push(request.headers.get('authorization'))
        return ok(1)
      }))
      await request('/api/v1/payments/complete', z.number(), { method: 'POST', body: { paymentId: 'test' } })
      expect(refresh).toHaveBeenCalledOnce()
      expect(headers).toEqual(['Bearer new'])
    })

    it('진행 중인 갱신을 주문도 기다린 뒤 한 번만 전송한다', async () => {
      await setup('/')
      const { promise, resolve } = Promise.withResolvers()
      const refresh = mockRefresh(() => promise)
      const seen = []
      server.use(http.post('*/api/v1/orders', ({ request }) => {
        seen.push(request.headers.get('authorization'))
        return ok(1)
      }))
      const reading = get()
      await vi.waitFor(() => expect(refresh).toHaveBeenCalledOnce())
      const order = request('/api/v1/orders', z.number(), { method: 'POST', body: { eventId: 'test' } })
      await flushPromises()
      expect(seen).toEqual([])
      resolve(ok(next))
      await expect(Promise.all([reading, order])).resolves.toEqual([42, 1])
      expect(refresh).toHaveBeenCalledOnce()
      expect(seen).toEqual(['Bearer new'])
    })
  })

  it('로그인이 필요한 화면은 로그인 화면으로 보내고 돌아올 경로를 남긴다', async () => {
    const router = await setup('/me/products?page=1')
    expect(router.currentRoute.value).toMatchObject({ name: 'login', query: { redirect: '/me/products?page=1' } })
  })

  it('로그인했거나 로그인이 필요 없는 화면은 막지 않는다', async () => {
    const router = await setup('/')
    expect(router.currentRoute.value.name).toBe('event-list')
    useAuthStore().setAccessToken('tok')
    await router.push('/me/products')
    expect(router.currentRoute.value.name).toBe('my-products')
  })

  it('요청에 토큰을 싣는다', async () => {
    let authorization
    server.use(
      http.get('*/api/v1/things', ({ request: req }) => {
        authorization = req.headers.get('Authorization')
        return HttpResponse.json({ success: true, data: 1 })
      }),
    )
    await setup('/')
    useAuthStore().setAccessToken('tok')
    await request('/api/v1/things', z.number())
    expect(authorization).toBe('Bearer tok')
  })

  it('토큰이 만료되면(401) 토큰을 지우고, 보던 경로를 남긴 채 로그인 화면으로 보낸다', async () => {
    useAuthStore().setAccessToken('old')
    const router = await setup('/me/products')
    respond401('TOKEN_EXPIRED')
    await expect(request('/api/v1/things', z.number())).rejects.toMatchObject({ status: 401 })
    await flushPromises()
    expect(useAuthStore().isLoggedIn).toBe(false)
    expect(router.currentRoute.value).toMatchObject({ name: 'login', query: { redirect: '/me/products' } })
  })

  describe('헤더의 조용한 조회(useQuietMeQuery)가 만료를 먼저 알아냈을 때', () => {
    let wrapper
    afterEach(() => wrapper.unmount())

    async function open(path, useQueries) {
      useAuthStore().setAccessToken('expired')
      const router = await setup(path)
      wrapper = mount(
        {
          setup() {
            useQueries()
            return () => null
          },
        },
        { global: { plugins: [getActivePinia(), [VueQueryPlugin, { queryClient: new QueryClient() }]] } },
      )
      await vi.waitFor(() => expect(useAuthStore().isLoggedIn).toBe(false))
      await flushPromises()
      return router
    }

    it('로그인 없이도 보는 화면이면 그대로 머문다', async () => {
      const router = await open('/', () => useQuietMeQuery())
      expect(router.currentRoute.value.name).toBe('event-list')
    })

    it('로그인이 필요한 화면이면 보던 경로를 남긴 채 로그인 화면으로 보낸다. 화면의 원래 조회와 겹쳐도 같다', async () => {
      const router = await open('/me/products?page=1', () => {
        useQuietMeQuery()
        useMeQuery()
      })
      expect(router.currentRoute.value).toMatchObject({ name: 'login', query: { redirect: '/me/products?page=1' } })
    })
  })

  it('로그인 화면에서 받은 401(로그인 실패)은 이동시키지 않는다', async () => {
    const router = await setup('/login?redirect=/me/products')
    respond401('LOGIN_FAILED')
    await expect(request('/api/v1/things', z.number())).rejects.toMatchObject({ status: 401 })
    await flushPromises()
    expect(router.currentRoute.value.fullPath).toBe('/login?redirect=/me/products')
  })

  it('로그인 화면에서 로그인에 실패해도 다른 탭의 로그인을 지우지 않는다', async () => {
    await setup('/login')
    localStorage.setItem('kift.accessToken', 'other-tab')
    respond401('LOGIN_FAILED')
    await expect(request('/api/v1/things', z.number())).rejects.toMatchObject({ status: 401 })
    expect(localStorage.getItem('kift.accessToken')).toBe('other-tab')
  })

  describe('다른 탭에서 로그인이 바뀌었을 때', () => {
    /** 다른 탭이 저장소를 바꾸면 브라우저가 이 탭에 storage 이벤트를 보낸다. */
    async function changeInOtherTab(token) {
      if (token) localStorage.setItem('kift.accessToken', token)
      else localStorage.removeItem('kift.accessToken')
      window.dispatchEvent(new StorageEvent('storage', { key: 'kift.accessToken' }))
      await flushPromises()
    }

    it('로그인과 로그아웃을 따라간다. 로그인 없이도 보는 화면이면 그대로 머문다', async () => {
      const router = await setup('/')
      await changeInOtherTab('tok')
      expect(useAuthStore().accessToken).toBe('tok')
      await changeInOtherTab(null)
      expect(useAuthStore().isLoggedIn).toBe(false)
      expect(router.currentRoute.value.name).toBe('event-list')
    })

    it('로그인이 필요한 화면에서 로그인이 풀리면 보던 경로를 남긴 채 로그인 화면으로 보낸다', async () => {
      useAuthStore().setAccessToken('tok')
      const router = await setup('/me/products?page=1')
      await changeInOtherTab(null)
      expect(router.currentRoute.value).toMatchObject({ name: 'login', query: { redirect: '/me/products?page=1' } })
    })

    it('결제 화면(logoOnly)에서는 로그인 화면으로 보내지 않는다', async () => {
      useAuthStore().setAccessToken('tok')
      const router = await setup('/checkout/1')
      await changeInOtherTab(null)
      expect(router.currentRoute.value.name).toBe('checkout')
    })
  })
})
