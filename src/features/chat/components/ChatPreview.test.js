// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import ChatPreview from './ChatPreview.vue'
import ChatPanel from './ChatPanel.vue'

afterEach(() => vi.unstubAllGlobals())

function preview(props, desktop = true) {
  vi.stubGlobal('matchMedia', () => ({ matches: desktop, addEventListener() {}, removeEventListener() {} }))
  return mount(ChatPreview, { props })
}

it('예시 계정을 바꾸면 채팅으로 시작하고 제재 원문과 작성 중인 글은 계정 간에 공유하지 않는다', async () => {
  const wrapper = preview({ demo: true })
  const [regularButton, adminButton] = wrapper.findAll('[aria-label="예시 계정"] button')
  expect(wrapper.findAllComponents(ChatPanel)).toHaveLength(1)
  const user = wrapper.getComponent(ChatPanel)
  expect(user.props('sanctionedUsers')).toEqual([])
  expect(user.text()).not.toContain('제재')
  await user.get('input').setValue('작성 중')
  await adminButton.trigger('click')
  const admin = wrapper.getComponent(ChatPanel)
  expect(admin.get('input').element.value).toBe('')
  const buttons = admin.findAll('[aria-label="채팅 화면"] button')
  expect(buttons).toHaveLength(2)
  expect(buttons[0].attributes('aria-pressed')).toBe('true')
  await buttons[1].trigger('click')
  expect(admin.text()).toContain('별사탕')
  await admin.get('li button').trigger('click')
  expect(admin.get('blockquote').text()).toContain('선착순')
  await regularButton.trigger('click')
  expect(wrapper.html()).not.toContain('선착순')
  expect(wrapper.text()).not.toContain('제재')
  expect(wrapper.get('input').element.value).toBe('작성 중')
})

it('실제 계정 화면에는 다른 권한으로 전환하는 기능이나 예시 제재 내역이 없다', () => {
  const wrapper = preview({ isAdmin: false, sanctionedUsers: [{ id: '1', nickname: '비공개' }] })
  expect(wrapper.findAllComponents(ChatPanel)).toHaveLength(1)
  expect(wrapper.find('[aria-label="예시 계정"]').exists()).toBe(false)
  expect(wrapper.getComponent(ChatPanel).props('sanctionedUsers')).toEqual([])
  expect(wrapper.text()).not.toContain('제재')
})
