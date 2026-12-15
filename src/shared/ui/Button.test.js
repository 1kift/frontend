// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import Button from './Button.vue'

describe('Button', () => {
  it('누르면 click이 한 번 간다. 기본은 폼을 제출하지 않는 버튼이다', async () => {
    const onClick = vi.fn()
    const wrapper = mount(Button, { slots: { default: '다시 시도' }, attrs: { onClick } })
    expect(wrapper.text()).toBe('다시 시도')
    expect(wrapper.attributes('type')).toBe('button')
    await wrapper.trigger('click')
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('type="submit"으로 폼을 제출하는 버튼을 만든다', () => {
    expect(mount(Button, { props: { type: 'submit' } }).attributes('type')).toBe('submit')
  })

  it('요청 중에는 누를 수 없고 요청 중 문구와 스피너를 보여 준다', async () => {
    const onClick = vi.fn()
    const wrapper = mount(Button, {
      props: { loading: true, loadingText: '로그인하는 중이에요' },
      slots: { default: '로그인하기' },
      attrs: { onClick },
    })
    expect(wrapper.attributes('disabled')).toBeDefined()
    expect(wrapper.attributes('aria-busy')).toBe('true')
    expect(wrapper.text()).toBe('로그인하는 중이에요')
    expect(wrapper.find('[aria-hidden="true"]').exists()).toBe(true)
    await wrapper.trigger('click')
    expect(onClick).not.toHaveBeenCalled()
  })

  it('요청 중 문구가 없으면 원래 문구를 그대로 둔다', () => {
    expect(mount(Button, { props: { loading: true }, slots: { default: '확인' } }).text()).toBe('확인')
  })

  it('비활성 모양은 disabled일 때만 쓴다 (요청 중에는 원래 모양, DESIGN.md "구매 버튼")', () => {
    const disabledClass = 'bg-surface-container-highest'
    expect(mount(Button, { props: { disabled: true } }).classes()).toContain(disabledClass)
    expect(mount(Button, { props: { loading: true } }).classes()).not.toContain(disabledClass)
    expect(mount(Button, { props: { disabled: true, loading: true } }).classes()).not.toContain(disabledClass)
  })

  it('variant마다 DESIGN.md의 button-primary, button-secondary 모양을 쓴다', () => {
    expect(mount(Button).classes()).toEqual(expect.arrayContaining(['bg-primary-container', 'h-14', 'rounded-md']))
    expect(mount(Button, { props: { variant: 'secondary' } }).classes()).toEqual(
      expect.arrayContaining(['bg-surface-container-high', 'h-12', 'rounded']),
    )
  })

  it('to를 주면 같은 모양의 링크가 된다', () => {
    const page = { template: '<div />' }
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/', name: 'event-list', component: page }],
    })
    const wrapper = mount(Button, {
      props: { variant: 'secondary', to: { name: 'event-list' } },
      slots: { default: '이벤트로 돌아가기' },
      global: { plugins: [router] },
    })
    expect(wrapper.element.tagName).toBe('A')
    expect(wrapper.attributes('href')).toBe('/')
    expect(wrapper.attributes('type')).toBeUndefined()
    expect(wrapper.attributes('aria-busy')).toBeUndefined()
    expect(wrapper.classes()).toContain('bg-surface-container-high')
  })
})
