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
import { useMeQuery, useQuietMeQuery } from '../api/auth.queries'
import { installAuth } from './auth.install'
import { useAuthStore } from './auth.store'

const page = { template: '<div />' }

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
