// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import AuthSignupForm from './AuthSignupForm.vue'

const EMPTY = { email: '', password: '', name: '', nickname: '', phone: '' }

let wrapper
function render(props = {}) {
  wrapper = mount(AuthSignupForm, { props: { modelValue: EMPTY, ...props }, attachTo: document.body })
  return wrapper
}
afterEach(() => wrapper.unmount())

describe('AuthSignupForm', () => {
  it('입력하면 그 필드만 바꾼 새 값을 알린다', async () => {
    render()
    await wrapper.get('input[name="nickname"]').setValue('길동')
    expect(wrapper.emitted('update:modelValue')).toEqual([[{ ...EMPTY, nickname: '길동' }]])
  })

  it('다섯 입력 모두 이름(label)이 연결되어 있다', () => {
    render()
    const inputs = wrapper.findAll('input')
    expect(inputs.map((i) => i.attributes('name'))).toEqual(Object.keys(EMPTY))
    for (const input of inputs) expect(wrapper.find(`label[for="${input.attributes('id')}"]`).exists()).toBe(true)
  })

  it('휴대폰 번호 칸에서 기프티콘을 이 번호로 보낸다고 안내한다', () => {
    render()
    const hintId = wrapper.get('input[name="phone"]').attributes('aria-describedby')
    expect(document.getElementById(hintId).textContent).toContain('구매한 기프티콘을 이 번호로 보내 드려요.')
  })

  it('필드 오류를 입력과 연결한다', () => {
    render({ fieldErrors: { phone: '번호를 확인해 주세요.' } })
    const phone = wrapper.get('input[name="phone"]')
    expect(phone.attributes('aria-invalid')).toBe('true')
    const described = phone.attributes('aria-describedby').split(' ')
    expect(described.map((id) => document.getElementById(id)?.textContent.trim())).toContain('번호를 확인해 주세요.')
    expect(wrapper.get('input[name="email"]').attributes('aria-invalid')).toBeUndefined()
  })

  it('제출했는데 오류가 있으면 첫 오류 입력으로 포커스를 옮긴다', async () => {
    render()
    await wrapper.get('form').trigger('submit')
    expect(wrapper.emitted('submit')).toHaveLength(1)
    await wrapper.setProps({ loading: true })
    await wrapper.setProps({ loading: false, fieldErrors: { nickname: '이미 있어요.', phone: '확인해 주세요.' } })
    await flushPromises()
    expect(document.activeElement.getAttribute('name')).toBe('nickname')
  })

  it('요청 중에는 버튼이 잠기고 제출되지 않는다', async () => {
    render({ loading: true })
    const button = wrapper.get('button')
    expect(button.attributes('disabled')).toBeDefined()
    expect(button.attributes('aria-busy')).toBe('true')
    await wrapper.get('form').trigger('submit')
    expect(wrapper.emitted('submit')).toBeUndefined()
  })

  it('전체 오류 문구를 알린다', () => {
    render({ errorMessage: '가입하지 못했어요.' })
    expect(wrapper.get('[role="alert"]').text()).toBe('가입하지 못했어요.')
  })
})
