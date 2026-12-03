// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import PaymentPayButton from './PaymentPayButton.vue'

describe('PaymentPayButton', () => {
  it('금액을 보여 주고, 누르면 submit을 알린다', async () => {
    const wrapper = mount(PaymentPayButton, { props: { totalAmount: 1000 } })
    expect(wrapper.text()).toBe('1,000원 결제하기')
    await wrapper.trigger('click')
    expect(wrapper.emitted('submit')).toHaveLength(1)
  })

  it('요청 중에는 비활성화되고 다시 누를 수 없다', async () => {
    const wrapper = mount(PaymentPayButton, { props: { totalAmount: 1000, loading: true } })
    expect(wrapper.attributes('disabled')).toBeDefined()
    expect(wrapper.attributes('aria-busy')).toBe('true')
    expect(wrapper.text()).toBe('결제창을 여는 중이에요')
    await wrapper.trigger('click')
    expect(wrapper.emitted('submit')).toBeUndefined()
  })

  it('disabled면 누를 수 없다', () => {
    const wrapper = mount(PaymentPayButton, { props: { totalAmount: 1000, disabled: true } })
    expect(wrapper.attributes('disabled')).toBeDefined()
  })
})
