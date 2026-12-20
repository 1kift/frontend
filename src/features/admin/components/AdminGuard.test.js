// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import AdminGuard from './AdminGuard.vue'

const page = { template: '<div />' }
const SCREENS = { 'admin-products': '/admin/products', 'admin-events': '/admin/events', 'admin-members': '/admin/members', 'admin-chats': '/admin/chats' }

async function render(props, { screens = Object.keys(SCREENS), path = '/' } = {}) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'event-list', component: page },
      ...screens.map((name) => ({ path: SCREENS[name], name, component: page })),
    ],
  })
  await router.push(path)
  return mount(AdminGuard, {
    props: { isAdmin: false, ...props },
    slots: { default: '<p data-test="content">관리자용 내용</p>' },
    global: { plugins: [router] },
  })
}
const hasContent = (wrapper) => wrapper.find('[data-test="content"]').exists()

describe('AdminGuard', () => {
  it('관리자에게만 관리자 메뉴와 내용을 보여 준다', async () => {
    const wrapper = await render({ isAdmin: true }, { path: '/admin/events' })
    expect(hasContent(wrapper)).toBe(true)
    const links = wrapper.get('nav[aria-label="관리자 메뉴"]').findAll('a')
    expect(links.map((link) => [link.text(), link.attributes('href'), link.attributes('aria-current')])).toEqual([
      ['상품', '/admin/products', undefined],
      ['이벤트', '/admin/events', 'page'],
      ['회원', '/admin/members', undefined],
      ['채팅', '/admin/chats', undefined],
    ])
  })

  it('아직 라우트가 없는 화면은 메뉴에서 뺀다', async () => {
    const wrapper = await render({ isAdmin: true }, { screens: ['admin-products'] })
    expect(wrapper.findAll('nav a').map((link) => link.text())).toEqual(['상품'])
  })

  it('관리자가 아니면 안내와 홈으로 가는 버튼만 보여 준다', async () => {
    const wrapper = await render()
    expect(hasContent(wrapper)).toBe(false)
    expect(wrapper.find('nav').exists()).toBe(false)
    expect(wrapper.text()).toContain('관리자만 볼 수 있는 화면이에요.')
    expect(wrapper.get('a').attributes('href')).toBe('/')
  })

  it('확인하는 중에는 관리자가 아니라고 하지 않는다', async () => {
    const wrapper = await render({ loading: true })
    expect(wrapper.get('[role="status"]').text()).toBe('관리자인지 확인하고 있어요.')
    expect(wrapper.text()).not.toContain('관리자만')
    expect(hasContent(wrapper)).toBe(false)
  })

  it('확인하지 못하면 오류를 보여 주고 다시 시도를 알린다', async () => {
    const wrapper = await render({ errorMessage: '관리자인지 확인하지 못했어요.' })
    expect(wrapper.get('[role="alert"]').text()).toBe('관리자인지 확인하지 못했어요.')
    await wrapper.get('button').trigger('click')
    expect(wrapper.emitted('retry')).toHaveLength(1)
    expect(hasContent(wrapper)).toBe(false)
  })
})
