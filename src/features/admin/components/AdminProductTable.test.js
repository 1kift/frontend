// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import AdminProductTable from './AdminProductTable.vue'

const COFFEE = { code: 'COFFEE-01', name: '아메리카노', price: 4500, stock: 1000, deleted: false }
const CHICKEN = { code: 'CHICKEN-01', name: '치킨', price: 20000, stock: 0, deleted: true }
const render = (props = {}) =>
  mount(AdminProductTable, { props: { items: [COFFEE, CHICKEN], emptyMessage: '상품이 없어요.', ...props } })
const row = (wrapper, index) => wrapper.findAll('tbody tr')[index]
const button = (wrapper, label) => wrapper.get(`button[aria-label="${label}"]`)

describe('AdminProductTable', () => {
  it('금액과 수량은 단위를 붙이고, 삭제한 상품에만 배지를 붙인다', () => {
    const wrapper = render()
    expect(row(wrapper, 0).text()).toContain('4,500원')
    expect(row(wrapper, 0).text()).toContain('1,000개')
    expect(row(wrapper, 0).text()).not.toContain('삭제됨')
    expect(row(wrapper, 1).text()).toContain('삭제됨')
  })

  it('있는 상품은 수정과 삭제를, 삭제한 상품은 복구를 할 수 있다', async () => {
    const wrapper = render()
    expect(row(wrapper, 0).findAll('button').map((item) => item.text())).toEqual(['수정', '삭제'])
    expect(row(wrapper, 1).findAll('button').map((item) => item.text())).toEqual(['복구'])
    await button(wrapper, '아메리카노 수정').trigger('click')
    await button(wrapper, '아메리카노 삭제').trigger('click')
    await button(wrapper, '치킨 복구').trigger('click')
    expect(wrapper.emitted('edit')).toEqual([[COFFEE]])
    expect(wrapper.emitted('remove')).toEqual([[COFFEE]])
    expect(wrapper.emitted('restore')).toEqual([[CHICKEN]])
  })

  it('복구하는 동안 복구 버튼을 모두 잠근다', () => {
    const wrapper = render({ items: [CHICKEN, { ...CHICKEN, code: 'B', name: '피자' }], restoringCode: 'CHICKEN-01' })
    expect(button(wrapper, '치킨 복구').attributes('aria-busy')).toBe('true')
    expect(button(wrapper, '피자 복구').attributes('disabled')).toBeDefined()
    expect(button(wrapper, '피자 복구').attributes('aria-busy')).toBe('false')
  })
})
