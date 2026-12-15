// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import TextField from './TextField.vue'

const render = (props = {}, attrs = {}) =>
  mount(TextField, { props: { modelValue: '', label: '이메일', ...props }, attrs })

describe('TextField', () => {
  it('이름(label)이 입력과 연결되고, 입력하면 새 값을 알린다', async () => {
    const wrapper = render()
    const input = wrapper.get('input')
    expect(wrapper.get('label').text()).toBe('이메일')
    expect(wrapper.get('label').attributes('for')).toBe(input.attributes('id'))
    await input.setValue('a@b.co')
    expect(wrapper.emitted('update:modelValue')).toEqual([['a@b.co']])
  })

  it('나머지 속성은 입력에 붙는다', () => {
    const input = render({ type: 'password' }, { name: 'password', autocomplete: 'new-password', required: true }).get(
      'input',
    )
    expect(input.attributes()).toMatchObject({ type: 'password', name: 'password', autocomplete: 'new-password' })
    expect(input.attributes('required')).toBeDefined()
  })

  it('도움말을 입력과 연결한다', () => {
    const wrapper = render({ hint: '8~20자' })
    const input = wrapper.get('input')
    expect(wrapper.get(`[id="${input.attributes('aria-describedby')}"]`).text()).toBe('8~20자')
    expect(input.attributes('aria-invalid')).toBeUndefined()
  })

  it('오류가 있으면 도움말 대신 오류를 보여 주고 입력과 연결한다', () => {
    const wrapper = render({ hint: '8~20자', errorMessage: '다시 확인해 주세요.' })
    const input = wrapper.get('input')
    expect(input.attributes('aria-invalid')).toBe('true')
    expect(wrapper.get(`[id="${input.attributes('aria-describedby')}"]`).text()).toBe('다시 확인해 주세요.')
    expect(wrapper.text()).not.toContain('8~20자')
  })

  it('바깥에서 준 aria-describedby(폼 전체 오류)도 함께 연결한다', () => {
    const own = render({ errorMessage: '오류' }, { 'aria-describedby': 'form-error' }).get('input')
    expect(own.attributes('aria-describedby').split(' ')).toEqual(['form-error', expect.any(String)])
    expect(render({}, { 'aria-describedby': 'form-error' }).get('input').attributes('aria-describedby')).toBe(
      'form-error',
    )
    expect(render().get('input').attributes('aria-describedby')).toBeUndefined()
  })
})
