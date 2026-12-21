// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { EVENT_PHASE } from '@/features/event'
import OrderPurchaseButton from './OrderPurchaseButton.vue'

// 2026-12-04 12:00 (서울)
const base = { openAt: Date.UTC(2026, 11, 4, 3, 0), price: 1000 }

describe('OrderPurchaseButton', () => {
  it('오픈이면 가격과 함께 구매를 권하고, 누르면 submit을 알린다', async () => {
    const wrapper = mount(OrderPurchaseButton, { props: { ...base, phase: EVENT_PHASE.OPEN } })
    expect(wrapper.text()).toBe('1,000원에 구매하기')
    expect(wrapper.attributes('disabled')).toBeUndefined()
    await wrapper.trigger('click')
    expect(wrapper.emitted('submit')).toHaveLength(1)
  })

  it.each([
    [EVENT_PHASE.SCHEDULED, '12:00 오픈'],
    [EVENT_PHASE.ALL_RESERVED, '모두 결제 중이에요'],
    [EVENT_PHASE.SOLD_OUT, '모두 팔렸어요'],
    [EVENT_PHASE.CLOSED, '이벤트가 끝났어요'],
  ])('%s 단계는 "%s"이고 누를 수 없다', async (phase, label) => {
    const wrapper = mount(OrderPurchaseButton, { props: { ...base, phase } })
    expect(wrapper.text()).toBe(label)
    expect(wrapper.attributes('disabled')).toBeDefined()
    expect(wrapper.attributes('aria-busy')).toBe('false')
    await wrapper.trigger('click')
    expect(wrapper.emitted('submit')).toBeUndefined()
  })

  it('요청 중에는 지금 하는 일을 보여 주고 다시 누를 수 없다', async () => {
    const wrapper = mount(OrderPurchaseButton, { props: { ...base, phase: EVENT_PHASE.OPEN, loading: true } })
    expect(wrapper.text()).toBe('주문하는 중이에요')
    expect(wrapper.attributes('disabled')).toBeDefined()
    expect(wrapper.attributes('aria-busy')).toBe('true')
    await wrapper.trigger('click')
    expect(wrapper.emitted('submit')).toBeUndefined()
  })

  it('phase는 EVENT_PHASE 값만 받는다', () => {
    const { validator } = OrderPurchaseButton.props.phase
    expect(Object.values(EVENT_PHASE).every(validator)).toBe(true)
    expect(validator('requesting')).toBe(false)
  })
})
