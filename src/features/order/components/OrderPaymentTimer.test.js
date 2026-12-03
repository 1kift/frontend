// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import OrderPaymentTimer from './OrderPaymentTimer.vue'

describe('OrderPaymentTimer', () => {
  it('남은 시간을 분:초로 보여 준다', () => {
    const wrapper = mount(OrderPaymentTimer, { props: { expiresAt: 61_000, now: 19_000 } })
    expect(wrapper.text()).toBe('남은 결제 시간 0:42')
    expect(wrapper.find('[role="timer"]').exists()).toBe(true)
  })

  it('now가 바뀌면 다시 그린다', async () => {
    const wrapper = mount(OrderPaymentTimer, { props: { expiresAt: 61_000, now: 1_000 } })
    expect(wrapper.text()).toContain('1:00')
    await wrapper.setProps({ now: 2_000 })
    expect(wrapper.text()).toContain('0:59')
  })

  it('마감이 지나면 안내 문구', () => {
    const wrapper = mount(OrderPaymentTimer, { props: { expiresAt: 61_000, now: 61_000 } })
    expect(wrapper.text()).toBe('결제 시간이 지났어요.')
  })

  it('마감 시각을 모르면 1분 안내만', () => {
    const wrapper = mount(OrderPaymentTimer, { props: { expiresAt: null, now: 1_000 } })
    expect(wrapper.text()).toBe('1분 안에 결제하지 않으면 주문이 취소돼요.')
  })
})
