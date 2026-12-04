// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { PAYMENT_RESULT_PHASE as P } from '../model/payment.model'
import PaymentResult from './PaymentResult.vue'

describe('PaymentResult', () => {
  it.each([
    [P.CONFIRMING, '결제를 확인하고 있어요'],
    [P.PAID, '결제가 완료됐어요'],
    [P.RETRYABLE, '결제가 완료되지 않았어요'],
    [P.REFUNDED, '결제가 취소됐어요'],
    [P.NOT_FOUND, '결제 정보를 찾을 수 없어요'],
    [P.UNKNOWN, '결제를 확인하지 못했어요'],
  ])('%s 단계의 제목은 "%s"', (phase, title) => {
    const wrapper = mount(PaymentResult, { props: { phase } })
    expect(wrapper.get('h2').text()).toBe(title)
  })

  it('확인 중에는 바쁨을 알린다', () => {
    const wrapper = mount(PaymentResult, { props: { phase: P.CONFIRMING } })
    expect(wrapper.get('section').attributes('aria-busy')).toBe('true')
  })

  it('완료면 주문 번호를 보여 준다', () => {
    const wrapper = mount(PaymentResult, { props: { phase: P.PAID, orderNo: 'order-1' } })
    expect(wrapper.text()).toContain('주문 번호')
    expect(wrapper.text()).toContain('order-1')
  })

  it('확인하지 못했으면 오류 안내와 다시 확인 버튼. 누르면 retry를 알린다', async () => {
    const wrapper = mount(PaymentResult, { props: { phase: P.UNKNOWN, errorMessage: '잠시 후 다시 확인해 주세요.' } })
    expect(wrapper.get('[role="alert"]').text()).toBe('잠시 후 다시 확인해 주세요.')
    await wrapper.get('button').trigger('click')
    expect(wrapper.emitted('retry')).toHaveLength(1)
  })

  it('환불됐으면 환불된다고 알린다', () => {
    const wrapper = mount(PaymentResult, { props: { phase: P.REFUNDED } })
    expect(wrapper.text()).toContain('환불')
  })

  it('다른 단계에는 다시 확인 버튼이 없다', () => {
    for (const phase of [P.CONFIRMING, P.PAID, P.RETRYABLE, P.REFUNDED, P.NOT_FOUND]) {
      expect(mount(PaymentResult, { props: { phase } }).find('button').exists()).toBe(false)
    }
  })

  it('다음 행동 링크는 페이지가 actions 슬롯으로 넣는다', () => {
    const wrapper = mount(PaymentResult, {
      props: { phase: P.NOT_FOUND },
      slots: { actions: '<a href="/">이벤트로 돌아가기</a>' },
    })
    expect(wrapper.get('a').text()).toBe('이벤트로 돌아가기')
  })

  it('phase는 정해진 값만 받는다', () => {
    const { validator } = PaymentResult.props.phase
    expect(Object.values(P).every(validator)).toBe(true)
    expect(validator('success')).toBe(false)
  })
})
