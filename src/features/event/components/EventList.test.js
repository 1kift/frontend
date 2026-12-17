// @vitest-environment jsdom
import { mount, RouterLinkStub } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import EventList from './EventList.vue'

const HOUR = 60 * 60_000
const NOW = Date.UTC(2026, 11, 4, 3, 0) // 서울 12:00
const toEvent = (eventId, openAt) => ({ eventId, price: 1000, openAt, closeAt: openAt + HOUR })

function render(events) {
  return mount(EventList, { props: { events, now: NOW }, global: { stubs: { RouterLink: RouterLinkStub } } })
}

describe('EventList', () => {
  it('받은 순서대로 기간, 가격, 지금 단계를 보여 준다', () => {
    const events = [toEvent('a', NOW - 2 * HOUR), toEvent('b', NOW), toEvent('c', NOW + HOUR)]
    const items = render(events).findAll('li')
    expect(items.map((item) => item.text())).toEqual([
      expect.stringMatching(/마감.*12월 4일 10:00 ~ 11:00.*1,000원/s),
      expect.stringMatching(/진행 중.*12월 4일 12:00 ~ 13:00.*1,000원/s),
      expect.stringMatching(/예정.*12월 4일 13:00 ~ 14:00.*1,000원/s),
    ])
  })

  it('한 줄을 누르면 그 이벤트의 상세로 간다', () => {
    const links = render([toEvent('a', NOW), toEvent('b', NOW + HOUR)]).findAllComponents(RouterLinkStub)
    expect(links.map((link) => link.props('to'))).toEqual([
      { name: 'event-detail', params: { eventId: 'a' } },
      { name: 'event-detail', params: { eventId: 'b' } },
    ])
  })
})
