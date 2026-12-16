// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import AppHeader from './AppHeader.vue'
import { routes } from './router/routes'

const auth = vi.hoisted(() => ({ isLoggedIn: null, logout: null }))
vi.mock('@/features/auth', () => ({ useAuth: () => auth }))

let wrapper
beforeEach(() => {
  auth.isLoggedIn = ref(false)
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
    routes: routes.map((route) => ({ ...route, component: page })),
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
