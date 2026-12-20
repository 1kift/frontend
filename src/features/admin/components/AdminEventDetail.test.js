// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import AdminEventDetail from './AdminEventDetail.vue'

const EVENT = {
  eventId: 'e1',
  productCode: 'COFFEE-01',
  productName: '아메리카노',
  price: 1000,
  totalStock: 10,
  remainingStock: 3,
  openAt: Date.parse('2026-12-04T12:00:00+09:00'),
  closeAt: Date.parse('2026-12-04T12:30:00+09:00'),
}
const button = (wrapper, text) => wrapper.findAll('button').find((item) => item.text() === text)

describe('AdminEventDetail', () => {
  it('목록에 없는 상품 이름과 수량까지 보여 준다', () => {
    const wrapper = mount(AdminEventDetail, { props: { event: EVENT } })
    const rows = wrapper.findAll('dl > div').map((row) => [row.get('dt').text(), row.get('dd').text()])
    expect(rows).toEqual([
      ['상품', '아메리카노 (COFFEE-01)'],
      ['판매 가격', '1,000원'],
      ['전체 수량', '10개'],
      ['남은 수량', '3개'],
      ['시작', '2026년 12월 4일 12:00'],
      ['종료', '2026년 12월 4일 12:30'],
    ])
  })

  it('불러오는 중과 실패를 알린다', async () => {
    const wrapper = mount(AdminEventDetail, { props: { event: null } })
    expect(wrapper.get('[role="status"]').text()).toBe('불러오는 중이에요.')
    await wrapper.setProps({ errorMessage: '없는 이벤트예요.' })
    expect(wrapper.get('[role="alert"]').text()).toBe('없는 이벤트예요.')
    await button(wrapper, '다시 시도').trigger('click')
    await button(wrapper, '닫기').trigger('click')
    expect(wrapper.emitted('retry')).toHaveLength(1)
    expect(wrapper.emitted('close')).toHaveLength(1)
  })
})
