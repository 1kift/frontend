// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import AdminEventForm from './AdminEventForm.vue'

const VALUES = { productCode: '', price: '1000', stock: '', openAt: '2026-12-04T12:00', closeAt: '' }
const OPTIONS = [
  { value: '', label: '상품을 골라 주세요' },
  { value: 'COFFEE-01', label: '아메리카노 (재고 90개)' },
]
const render = (props = {}) =>
  mount(AdminEventForm, {
    props: { mode: 'create', ready: true, modelValue: VALUES, productOptions: OPTIONS, ...props },
  })

describe('AdminEventForm', () => {
  it.each([
    ['create', '이벤트 등록', '등록하기'],
    ['edit', '이벤트 수정', '수정하기'],
  ])('%s: 제목과 저장 버튼', (mode, title, submitText) => {
    const wrapper = render({ mode })
    expect(wrapper.get('h2').text()).toBe(title)
    expect(wrapper.get('button[type="submit"]').text()).toBe(submitText)
  })

  it('상품은 고르고, 시각은 날짜와 시각 입력으로 받는다', () => {
    const wrapper = render()
    expect(wrapper.findAll('option').map((option) => option.text())).toEqual(OPTIONS.map(({ label }) => label))
    expect(wrapper.findAll('input').map((input) => [input.attributes('name'), input.attributes('type')])).toEqual([
      ['price', 'text'],
      ['stock', 'text'],
      ['openAt', 'datetime-local'],
      ['closeAt', 'datetime-local'],
    ])
    expect(wrapper.get('input[name="openAt"]').element.value).toBe('2026-12-04T12:00')
  })

  it('바꾸면 그 칸만 바꾼 새 값을 알린다', async () => {
    const wrapper = render()
    await wrapper.get('select').setValue('COFFEE-01')
    await wrapper.get('input[name="stock"]').setValue('10')
    expect(wrapper.emitted('update:modelValue')).toEqual([
      [{ ...VALUES, productCode: 'COFFEE-01' }],
      [{ ...VALUES, stock: '10' }],
    ])
  })

  it('칸마다 오류를 보여 준다', () => {
    const wrapper = render({ fieldErrors: { productCode: '골라 주세요.', closeAt: '늦게 넣어 주세요.' } })
    const invalid = wrapper.findAll('[aria-invalid="true"]').map((field) => field.attributes('name'))
    expect(invalid).toEqual(['productCode', 'closeAt'])
  })
})
