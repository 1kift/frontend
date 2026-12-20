// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import SelectField from './SelectField.vue'
import TextField from './TextField.vue'

const options = [
  { value: '', label: '전체' },
  { value: 'active', label: '활성 회원' },
  { value: 'withdrawn', label: '탈퇴 회원' },
]
const render = (props = {}, attrs = {}) =>
  mount(SelectField, { props: { modelValue: '', label: '회원 상태', options, ...props }, attrs })

describe('SelectField', () => {
  it('이름(label)이 입력과 연결되고, 고를 수 있는 값을 차례로 보여 준다', () => {
    const wrapper = render({ modelValue: 'active' })
    const select = wrapper.get('select')
    expect(wrapper.get('label').text()).toBe('회원 상태')
    expect(wrapper.get('label').attributes('for')).toBe(select.attributes('id'))
    expect(wrapper.findAll('option').map((option) => option.text())).toEqual(['전체', '활성 회원', '탈퇴 회원'])
    expect(select.element.value).toBe('active')
  })

  it('고르면 새 값을 알린다', async () => {
    const wrapper = render()
    await wrapper.get('select').setValue('withdrawn')
    expect(wrapper.emitted('update:modelValue')).toEqual([['withdrawn']])
  })

  it('선택 목록이 나중에 와도 정해 둔 값을 고른 상태로 보여 준다', async () => {
    const wrapper = render({ modelValue: 'withdrawn', options: [] })
    await wrapper.setProps({ options })
    expect(wrapper.get('select').element.value).toBe('withdrawn')
  })

  it('나머지 속성은 입력에 붙는다', () => {
    const select = render({}, { name: 'withdrawn', required: true }).get('select')
    expect(select.attributes('name')).toBe('withdrawn')
    expect(select.attributes('required')).toBeDefined()
  })

  it('도움말을 입력과 연결하고, 오류가 있으면 오류로 바꾼다', async () => {
    const wrapper = render({ hint: '탈퇴 여부로 거를 수 있어요.' })
    const message = () => wrapper.get(`[id="${wrapper.get('select').attributes('aria-describedby')}"]`).text()
    expect(message()).toBe('탈퇴 여부로 거를 수 있어요.')
    expect(wrapper.get('select').attributes('aria-invalid')).toBeUndefined()
    await wrapper.setProps({ errorMessage: '하나를 골라 주세요.' })
    expect(message()).toBe('하나를 골라 주세요.')
    expect(wrapper.get('select').attributes('aria-invalid')).toBe('true')
  })

  it('TextField와 같은 모양이다 (DESIGN.md "등록·수정 폼")', () => {
    for (const errorMessage of [null, '오류']) {
      const text = mount(TextField, { props: { modelValue: '', label: '이름', errorMessage } })
      expect(render({ errorMessage }).get('select').classes().sort()).toEqual(text.get('input').classes().sort())
    }
  })
})
