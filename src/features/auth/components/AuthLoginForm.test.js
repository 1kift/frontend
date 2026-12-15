// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import AuthLoginForm from './AuthLoginForm.vue'

async function fill(wrapper) {
  await wrapper.get('input[type="email"]').setValue('user1@gmail.com')
  await wrapper.get('input[type="password"]').setValue('asdf1234')
}

describe('AuthLoginForm', () => {
  it('제출하면 입력한 이메일과 비밀번호를 알린다', async () => {
    const wrapper = mount(AuthLoginForm)
    await fill(wrapper)
    await wrapper.get('form').trigger('submit')
    expect(wrapper.emitted('submit')).toEqual([[{ email: 'user1@gmail.com', password: 'asdf1234' }]])
  })

  it('입력마다 이름(label)이 연결되어 있고 비밀번호 관리자가 알아볼 수 있다', () => {
    const wrapper = mount(AuthLoginForm)
    for (const input of wrapper.findAll('input')) {
      expect(wrapper.find(`label[for="${input.attributes('id')}"]`).exists()).toBe(true)
    }
    expect(wrapper.findAll('input').map((i) => i.attributes('autocomplete'))).toEqual(['username', 'current-password'])
  })

  it('요청 중에는 버튼이 잠기고 제출되지 않는다', async () => {
    const wrapper = mount(AuthLoginForm, { props: { loading: true } })
    const button = wrapper.get('button')
    expect(button.attributes('disabled')).toBeDefined()
    expect(button.attributes('aria-busy')).toBe('true')
    expect(button.text()).toBe('로그인하는 중이에요')
    await wrapper.get('form').trigger('submit')
    expect(wrapper.emitted('submit')).toBeUndefined()
  })

  it('오류 문구를 알리고 두 입력과 연결한다', () => {
    const wrapper = mount(AuthLoginForm, { props: { errorMessage: '맞지 않아요.' } })
    const alert = wrapper.get('[role="alert"]')
    expect(alert.text()).toBe('맞지 않아요.')
    for (const input of wrapper.findAll('input')) {
      expect(wrapper.get(`[id="${input.attributes('aria-describedby')}"]`).text()).toBe('맞지 않아요.')
    }
  })
})
