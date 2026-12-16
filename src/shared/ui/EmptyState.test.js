// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import EmptyState from './EmptyState.vue'

const message = '아직 주문한 상품이 없어요.'

describe('EmptyState', () => {
  it('무엇이 없는지 한 문장으로 보여 준다. 기본은 버튼이 없다', () => {
    const wrapper = mount(EmptyState, { props: { message } })
    expect(wrapper.text()).toBe(message)
    expect(wrapper.find('a, button').exists()).toBe(false)
  })

  it('오류가 아니므로 alert로 알리지 않는다', () => {
    const wrapper = mount(EmptyState, { props: { message } })
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
  })

  it('배경 없이 왼쪽 정렬하고 문구는 보조 글자색을 쓴다 (DESIGN.md 빈 상태)', () => {
    const wrapper = mount(EmptyState, { props: { message } })
    expect(wrapper.classes()).toEqual(expect.arrayContaining(['items-start', 'gap-space-md']))
    expect(wrapper.classes().some((name) => /^(bg|border)-/.test(name))).toBe(false)
    expect(wrapper.get('p').classes()).toEqual(
      expect.arrayContaining(['font-body-md', 'text-body-md', 'text-on-surface-variant']),
    )
  })

  it('다음에 할 일이 있으면 actions 슬롯으로 문구 아래에 놓는다', () => {
    const wrapper = mount(EmptyState, { props: { message }, slots: { actions: '<a href="/">이벤트 보러 가기</a>' } })
    expect(wrapper.get('a').text()).toBe('이벤트 보러 가기')
    expect(wrapper.get('p').text()).toBe(message)
    expect(wrapper.get('p').element.nextElementSibling).toBe(wrapper.get('a').element)
  })
})
