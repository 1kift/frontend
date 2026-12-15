// @vitest-environment jsdom
import { flushPromises } from '@vue/test-utils'
import { http, HttpResponse } from 'msw'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { z } from 'zod'
import { server } from '@/mocks/server'
import { request, setAuthTokenProvider, setUnauthorizedHandler } from '@/shared/api/http'
import { installAuth } from './auth.install'
import { useAuthStore } from './auth.store'

const page = { template: '<div />' }

async function setup(path) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'event-list', component: page },
      { path: '/login', name: 'login', component: page },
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
  sessionStorage.clear()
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

  it('로그인 화면에서 받은 401(로그인 실패)은 이동시키지 않는다', async () => {
    const router = await setup('/login?redirect=/me/products')
    respond401('LOGIN_FAILED')
    await expect(request('/api/v1/things', z.number())).rejects.toMatchObject({ status: 401 })
    await flushPromises()
    expect(router.currentRoute.value.fullPath).toBe('/login?redirect=/me/products')
  })
})
