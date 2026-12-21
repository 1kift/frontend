// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { EVENT_PHASE } from '../model/event.model'
import EventFeature from './EventFeature.vue'

const OPEN_AT = Date.UTC(2026, 11, 4, 3, 0) // 서울 12:00
const event = { eventId: 'event-1', price: 1000, openAt: OPEN_AT, closeAt: OPEN_AT + 30 * 60_000 }

function render(phase, now, productName) {
  return mount(EventFeature, { props: { event, phase, now, productName }, slots: { action: '<button>구매</button>' } })
}

describe('EventFeature', () => {
  it('예정: 오픈까지 남은 시간, 기간, 가격, 페이지가 넣은 구매 버튼을 보여 준다', () => {
    const wrapper = render(EVENT_PHASE.SCHEDULED, OPEN_AT - 65_000)
    expect(wrapper.get('h2').text()).toBe('곧 이벤트가 열려요')
    expect(wrapper.text()).toContain('12월 4일 12:00 ~ 12:30')
    expect(wrapper.text()).toContain('1,000원')
    expect(wrapper.text()).toContain('오픈까지 남은 시간')
    expect(wrapper.get('[role="timer"]').text().replace(/\s/g, '')).toBe('00시간:01분:05초')
    expect(wrapper.get('button').text()).toBe('구매')
  })

  it('진행 중: 마감까지 남은 시간을 보여 준다', () => {
    const wrapper = render(EVENT_PHASE.OPEN, OPEN_AT)
    expect(wrapper.get('h2').text()).toBe('지금 살 수 있어요')
    expect(wrapper.text()).toContain('마감까지 남은 시간')
    expect(wrapper.get('[role="timer"]').text().replace(/\s/g, '')).toBe('00시간:30분:00초')
  })

  it('진행 중이고 상품 이름을 알면 문구 대신 상품 이름이 제목이다. 다른 단계의 제목은 그대로다', () => {
    expect(render(EVENT_PHASE.OPEN, OPEN_AT, '아메리카노').get('h2').text()).toBe('아메리카노')
    expect(
      render(EVENT_PHASE.SCHEDULED, OPEN_AT - 1_000, '아메리카노')
        .get('h2')
        .text(),
    ).toBe('곧 이벤트가 열려요')
    expect(render(EVENT_PHASE.CLOSED, event.closeAt, '아메리카노').get('h2').text()).toBe('이벤트가 끝났어요')
  })

  it('마감: 카운트다운이 없다', () => {
    const wrapper = render(EVENT_PHASE.CLOSED, event.closeAt)
    expect(wrapper.get('h2').text()).toBe('이벤트가 끝났어요')
    expect(wrapper.find('[role="timer"]').exists()).toBe(false)
  })

  it('카운트다운은 화면 낭독기가 매초 읽지 않게 aria-live를 쓰지 않는다', () => {
    expect(render(EVENT_PHASE.SCHEDULED, OPEN_AT - 1_000).html()).not.toContain('aria-live')
  })
})
