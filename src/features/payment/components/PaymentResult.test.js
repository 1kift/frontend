// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { PAYMENT_RESULT_PHASE as P } from '../model/payment.model'
import PaymentResult from './PaymentResult.vue'

describe('PaymentResult', () => {
  it.each([
    [P.REQUESTED, '결제 요청이 끝났어요'],
    [P.FAILED, '결제가 완료되지 않았어요'],
    [P.NOT_FOUND, '결제 정보를 찾을 수 없어요'],
  ])('%s 단계의 제목은 "%s"', (phase, title) => {
    const wrapper = mount(PaymentResult, { props: { phase } })
    expect(wrapper.get('h2').text()).toBe(title)
  })

  it('요청이 끝났어도 "결제가 완료됐어요"라고 하지 않는다 (서버 확인 전, docs/PRD.md 문제 5)', () => {
    const wrapper = mount(PaymentResult, { props: { phase: P.REQUESTED } })
    expect(wrapper.text()).not.toContain('완료됐어요')
    expect(wrapper.text()).toContain('결제가 확인되면 내 상품에서 볼 수 있어요.')
  })

  it('버튼은 없다. 다음 행동 링크는 페이지가 actions 슬롯으로 넣는다', () => {
    const wrapper = mount(PaymentResult, {
      props: { phase: P.FAILED },
      slots: { actions: '<a href="/">이벤트로 돌아가기</a>' },
    })
    expect(wrapper.find('button').exists()).toBe(false)
    expect(wrapper.get('a').text()).toBe('이벤트로 돌아가기')
  })

  it('phase는 정해진 값만 받는다', () => {
    const { validator } = PaymentResult.props.phase
    expect(Object.values(P).every(validator)).toBe(true)
    expect(validator('paid')).toBe(false)
  })
})
