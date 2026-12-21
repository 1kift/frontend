// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { EVENT_PHASE } from '../model/event.model'
import EventDetail from './EventDetail.vue'

const OPEN_AT = Date.UTC(2026, 11, 4, 3, 0) // 서울 12:00
const event = {
  eventId: 'event-1',
  productName: '아메리카노',
  price: 1000,
  totalStock: 10,
  remainingStock: 7,
  winners: [
    { nickname: '커피좋아', mine: false },
    { nickname: '나는당첨', mine: true },
  ],
  openAt: OPEN_AT,
  closeAt: OPEN_AT + 30 * 60_000,
}

function render(phase, now, patch) {
  return mount(EventDetail, { props: { event: { ...event, ...patch }, phase, now } })
}

describe('EventDetail', () => {
  it('오픈 전: 상품, 가격, 기간, 전체 수량과 오픈까지 남은 시간. 남은 수량과 당첨자는 없다', () => {
    const wrapper = render(EVENT_PHASE.SCHEDULED, OPEN_AT - 65_000)
    expect(wrapper.get('h2').text()).toBe('아메리카노')
    const text = wrapper.text()
    expect(text).toContain('예정')
    expect(text).toContain('12월 4일 12:00 ~ 12:30')
    expect(text).toContain('1,000원')
    expect(text).toMatch(/전체 수량\s*10개/)
    expect(text).toContain('오픈까지 남은 시간')
    expect(text).not.toContain('남은 수량')
    expect(text).not.toContain('당첨자')
  })

  it('진행 중: 남은 수량과 마감까지 남은 시간을 더 보여 준다. 당첨자는 아직 없다', () => {
    const text = render(EVENT_PHASE.OPEN, OPEN_AT).text()
    expect(text).toMatch(/전체 수량\s*10개/)
    expect(text).toMatch(/남은 수량\s*7개/)
    expect(text).toContain('마감까지 남은 시간')
    expect(text).not.toContain('커피좋아')
  })

  it('모두 결제 중: 남은 수량 0개와 다시 살 수 있다는 안내, 마감까지 남은 시간을 보여 준다', () => {
    const text = render(EVENT_PHASE.ALL_RESERVED, OPEN_AT, { remainingStock: 0 }).text()
    expect(text).toContain('결제 대기')
    expect(text).toMatch(/남은 수량\s*0개/)
    expect(text).toContain('결제되지 않은 수량이 나오면 다시 살 수 있어요.')
    expect(text).toContain('마감까지 남은 시간')
  })

  it('품절: 남은 수량 0개를 보여 주고 카운트다운은 없다', () => {
    const wrapper = render(EVENT_PHASE.SOLD_OUT, OPEN_AT, { remainingStock: 0 })
    expect(wrapper.text()).toContain('품절')
    expect(wrapper.text()).toMatch(/남은 수량\s*0개/)
    expect(wrapper.text()).not.toContain('다시 살 수 있어요')
    expect(wrapper.find('[role="timer"]').exists()).toBe(false)
  })

  it('마감: 당첨자를 받은 순서대로 보여 주고 내 당첨을 표시한다. 수량과 카운트다운은 없다', () => {
    const wrapper = render(EVENT_PHASE.CLOSED, event.closeAt)
    const items = wrapper.findAll('li').map((item) => item.text())
    expect(items).toHaveLength(2)
    expect(items[0]).toBe('커피좋아')
    expect(items[1]).toMatch(/나는당첨\s*내 당첨/)
    expect(wrapper.text()).not.toContain('수량')
    expect(wrapper.find('[role="timer"]').exists()).toBe(false)
  })

  it('마감됐는데 당첨자가 없으면 빈 상태를 보여 준다', () => {
    const wrapper = render(EVENT_PHASE.CLOSED, event.closeAt, { winners: [] })
    expect(wrapper.find('li').exists()).toBe(false)
    expect(wrapper.text()).toContain('아직 당첨자가 없어요.')
  })
})
