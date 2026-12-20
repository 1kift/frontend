// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import AdminProductForm from './AdminProductForm.vue'

const VALUES = { code: 'COFFEE-01', name: '아메리카노', price: '4500', stock: '100' }
const render = (props = {}) =>
  mount(AdminProductForm, { props: { mode: 'create', ready: true, modelValue: VALUES, ...props } })
const names = (wrapper) => wrapper.findAll('input').map((input) => input.attributes('name'))

describe('AdminProductForm', () => {
  it('등록은 코드부터 모두 입력한다', () => {
    const wrapper = render()
    expect(wrapper.get('h2').text()).toBe('상품 등록')
    expect(names(wrapper)).toEqual(['code', 'name', 'price', 'stock'])
    expect(wrapper.get('button[type="submit"]').text()).toBe('등록하기')
  })

  it('수정은 바꿀 수 없는 코드를 글자로만 보여 준다', () => {
    const wrapper = render({ mode: 'edit' })
    expect(wrapper.get('h2').text()).toBe('상품 수정')
    expect(names(wrapper)).toEqual(['name', 'price', 'stock'])
    expect(wrapper.text()).toContain('COFFEE-01')
    expect(wrapper.get('button[type="submit"]').text()).toBe('수정하기')
  })

  it('입력하면 그 칸만 바꾼 새 값을 알린다', async () => {
    const wrapper = render()
    await wrapper.get('input[name="stock"]').setValue('50')
    expect(wrapper.emitted('update:modelValue')).toEqual([[{ ...VALUES, stock: '50' }]])
  })

  it('칸마다 오류를 보여 준다', () => {
    const wrapper = render({ fieldErrors: { price: '정가를 확인해 주세요.' } })
    expect(wrapper.get('input[name="price"]').attributes('aria-invalid')).toBe('true')
    expect(wrapper.get('input[name="stock"]').attributes('aria-invalid')).toBeUndefined()
    expect(wrapper.text()).toContain('정가를 확인해 주세요.')
  })
})
