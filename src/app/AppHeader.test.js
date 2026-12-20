// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import AppHeader from './AppHeader.vue'
import { routes } from './router/routes'

const auth = vi.hoisted(() => ({ isLoggedIn: null, logout: null, me: null, useQuietMeQuery: null }))
// useMeQuery는 일부러 넣지 않는다. 헤더가 그것을 쓰면 로그인이 만료됐을 때 홈에서도 로그인 화면으로 이동한다.
vi.mock('@/features/auth', () => ({ useAuth: () => auth, useQuietMeQuery: () => auth.useQuietMeQuery() }))

let wrapper
beforeEach(() => {
  auth.isLoggedIn = ref(false)
  auth.me = ref(undefined) // 내 정보. 확인하는 중이거나 실패하면 undefined
  auth.useQuietMeQuery = vi.fn(() => ({ data: auth.me }))
  auth.logout = vi.fn(() => {
    auth.isLoggedIn.value = false
  })
})
afterEach(() => wrapper.unmount())

/** 실제 라우트 표를 쓰되 화면은 그리지 않는다. */
async function setup(path) {
  const page = { template: '<div />' }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      ...routes.map((route) => ({ ...route, component: page })),
      { path: '/admin/members', name: 'admin-members', component: page },
    ],
  })
  await router.push(path)
  wrapper = mount(AppHeader, { global: { plugins: [router] } })
  return router
}

const links = () => wrapper.findAll('a').map((link) => [link.text(), link.attributes('href')])

describe('AppHeader', () => {
  it('로그인 전: 로고와 로그인. 로그인하면 보던 화면으로 돌아온다', async () => {
    await setup('/events/1')
    expect(links()).toEqual([
      ['Kift', '/'],
      ['로그인', '/login?redirect=/events/1'],
    ])
    expect(wrapper.find('button').exists()).toBe(false)
  })

  it('로그인 후: 로고, 내 상품, 로그아웃', async () => {
    auth.isLoggedIn.value = true
    await setup('/')
    expect(links()).toEqual([
      ['Kift', '/'],
      ['내 상품', '/me/products'],
    ])
    expect(wrapper.get('button').text()).toBe('로그아웃')
  })

  it('관리자에게만 관리자 메뉴를 보여 준다. 권한을 확인하기 전에는 보이지 않는다', async () => {
    auth.isLoggedIn.value = true
    await setup('/')
    expect(wrapper.text()).not.toContain('관리자')
    auth.me.value = { role: 'USER' }
    await flushPromises()
    expect(wrapper.text()).not.toContain('관리자')
    auth.me.value = { role: 'ADMIN' }
    await flushPromises()
    expect(links()).toEqual([
      ['Kift', '/'],
      ['관리자', '/admin/products'],
      ['내 상품', '/me/products'],
    ])
  })

  it.each([
    ['/admin/products', 'page'],
    ['/admin/members', 'page'],
    ['/me/products', undefined],
  ])('관리자 화면 어디에서나 관리자 메뉴를 지금 보는 화면으로 표시한다 (%s)', async (path, current) => {
    auth.isLoggedIn.value = true
    auth.me.value = { role: 'ADMIN' }
    await setup(path)
    expect(wrapper.get('a[href="/admin/products"]').attributes('aria-current')).toBe(current)
  })

  it('로그인하지 않았거나 결제 중이면 내 정보를 조회하지 않는다', async () => {
    await setup('/')
    wrapper.unmount()
    auth.isLoggedIn.value = true
    await setup('/checkout/order-1')
    expect(auth.useQuietMeQuery).not.toHaveBeenCalled()
  })

  it('로그아웃하면 토큰을 지우고 홈으로 간다', async () => {
    auth.isLoggedIn.value = true
    const router = await setup('/me/products')
    await wrapper.get('button').trigger('click')
    await flushPromises()
    expect(auth.logout).toHaveBeenCalledOnce()
    expect(router.currentRoute.value.name).toBe('event-list')
    expect(wrapper.text()).toContain('로그인')
  })

  it('결제 화면에서는 로고만 보여 준다', async () => {
    auth.isLoggedIn.value = true
    await setup('/checkout/order-1')
    expect(links()).toEqual([['Kift', '/']])
    expect(wrapper.find('button').exists()).toBe(false)
  })

  it('로그인 화면에는 로그인 링크가 없다', async () => {
    await setup('/login?redirect=/me/products')
    expect(links()).toEqual([['Kift', '/']])
  })

  it.each([
    ['/signup', '/login'],
    ['/signup?redirect=/me/products', '/login?redirect=/me/products'],
  ])('회원가입 화면(%s)의 로그인 링크는 받은 redirect만 넘긴다', async (path, href) => {
    await setup(path)
    expect(links()).toEqual([
      ['Kift', '/'],
      ['로그인', href],
    ])
  })
})
