// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { ORDER_STATUS } from '../model/order.model'
import OrderList from './OrderList.vue'

const ORDER = {
  orderNo: 'order-1',
  productName: '아메리카노',
  quantity: 1,
  totalAmount: 1000,
  status: ORDER_STATUS.PAID,
  payable: false,
  orderedAt: Date.UTC(2026, 11, 4, 3, 0), // 2026-12-04 12:00 (서울)
}

describe('OrderList', () => {
  it('주문마다 상태, 상품, 주문 시각, 수량, 금액을 보여 준다', () => {
    const text = mount(OrderList, { props: { orders: [ORDER] } }).text()
    for (const part of ['결제 완료', '아메리카노', '12월 4일 12:00', '1개', '1,000원']) expect(text).toContain(part)
  })

  it('상품 이름을 모르면 모른다고 알린다', () => {
    const wrapper = mount(OrderList, { props: { orders: [{ ...ORDER, productName: null }] } })
    expect(wrapper.text()).toContain('상품 이름을 확인할 수 없어요')
  })

  it('결제하기 버튼은 서버가 결제할 수 있다고 한 주문에만 있고, 누르면 주문 번호를 알린다', async () => {
    const orders = [
      { ...ORDER, orderNo: 'order-2', status: ORDER_STATUS.AWAITING_PAYMENT, payable: true },
      { ...ORDER, status: ORDER_STATUS.AWAITING_PAYMENT, payable: false },
    ]
    const wrapper = mount(OrderList, { props: { orders } })
    const buttons = wrapper.findAll('button')
    expect(buttons).toHaveLength(1)
    await buttons[0].trigger('click')
    expect(wrapper.emitted('select')).toEqual([['order-2']])
  })
})
