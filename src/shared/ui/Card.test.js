// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import Card from './Card.vue'

describe('Card', () => {
  afterEach(() => vi.restoreAllMocks())

  it('기본은 내용을 감싸는 div 카드다', () => {
    const wrapper = mount(Card, { slots: { default: '<h2>주문 내용</h2>' } })
    expect(wrapper.element.tagName).toBe('DIV')
    expect(wrapper.get('h2').text()).toBe('주문 내용')
    expect(wrapper.classes()).toEqual(expect.arrayContaining(['bg-surface-container', 'text-on-surface', 'rounded-md']))
  })

  it('inset은 카드 안쪽 칸의 색과 좁은 여백을 쓴다 (DESIGN.md card-inset)', () => {
    const classes = mount(Card, { props: { variant: 'inset' } }).classes()
    expect(classes).toEqual(expect.arrayContaining(['bg-surface-container-low', 'p-space-md', 'rounded-md']))
    expect(classes).not.toContain('bg-surface-container')
    expect(classes).not.toContain('p-space-lg')
  })

  it('as로 의미에 맞는 태그를 쓰고, 이름(aria-*)과 배치 class를 그대로 받는다', () => {
    const wrapper = mount(Card, { props: { as: 'section' }, attrs: { 'aria-labelledby': 'title', class: 'flex' } })
    expect(wrapper.element.tagName).toBe('SECTION')
    expect(wrapper.attributes('aria-labelledby')).toBe('title')
    expect(wrapper.classes()).toEqual(expect.arrayContaining(['flex', 'bg-surface-container']))
  })

  it('정해지지 않은 variant와 태그는 개발 중 경고한다', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const warnings = () => warn.mock.calls.map(([message]) => message).join('\n')
    mount(Card, { props: { variant: 'default', as: 'li' } })
    expect(warnings()).toBe('')
    mount(Card, { props: { variant: 'glow', as: 'button' } })
    expect(warnings()).toContain('"variant"')
    expect(warnings()).toContain('"as"')
  })
})
