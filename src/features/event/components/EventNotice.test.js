// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import EventNotice from './EventNotice.vue'

describe('EventNotice', () => {
  it('필독 제목 아래에 안내를 순서대로 보여 준다', () => {
    const wrapper = mount(EventNotice)
    expect(wrapper.get('h2').text()).toBe('필독!')
    expect(wrapper.findAll('li').map((item) => item.text())).toEqual([
      '모든 상품을 1,000원에 판매해요.',
      '모바일 대신 웹으로 결제하세요.',
      '1분 안에 결제를 완료하지 않으면 상품을 놓칠 수 있어요.',
      '실수로 주문 창에서 벗어난 경우 내 상품에서 이어서 결제할 수 있어요.',
      '결제 금액은 전액 환불돼요. (사실상 공짜!!)',
    ])
  })
})
