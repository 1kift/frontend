// @vitest-environment jsdom
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { EVENT_PHASE } from '../model/event.model'
import EventFeature from './EventFeature.vue'

const OPEN_AT = Date.UTC(2026, 11, 4, 3, 0) // 서울 12:00
const event = { eventId: 'event-1', price: 1000, openAt: OPEN_AT, closeAt: OPEN_AT + 30 * 60_000 }
enableAutoUnmount(afterEach)

function render(phase, now, productName) {
  return mount(EventFeature, { props: { event, phase, now, productName }, slots: { action: '<button>구매</button>' } })
}

describe('EventFeature', () => {
  function resize(width, height) {
    vi.stubGlobal('innerWidth', width)
    vi.stubGlobal('innerHeight', height)
    window.dispatchEvent(new Event('resize'))
    return nextTick()
  }

  beforeEach(() => resize(1440, 900))
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('오픈할 때 대기 버튼을 교체하고, 시간·상품명이 바뀌어도 같은 버튼과 자리를 유지한다', async () => {
    const wrapper = render(EVENT_PHASE.SCHEDULED, OPEN_AT - 1000)
    const waiting = wrapper.get('button').element
    await wrapper.setProps({ phase: EVENT_PHASE.OPEN, now: OPEN_AT })
    const purchase = wrapper.get('button').element
    expect(purchase).not.toBe(waiting)
    expect(wrapper.findAll('button')).toHaveLength(1)
    await wrapper.setProps({ now: OPEN_AT + 1000, productName: '아메리카노' })
    expect(wrapper.get('button').element).toBe(purchase)
    await wrapper.setProps({ phase: EVENT_PHASE.SOLD_OUT })
    expect(wrapper.get('button').element).not.toBe(purchase)
    expect(wrapper.find('.fixed').exists()).toBe(false)
  })

  it('작은 창에서는 오픈 전부터 안내하고, 열려도 구매 버튼을 만들지 않는다', async () => {
    await resize(390, 844)
    const random = vi.spyOn(Math, 'random')
    const wrapper = render(EVENT_PHASE.SCHEDULED, OPEN_AT - 1000)
    expect(wrapper.find('button').exists()).toBe(false)
    expect(wrapper.text()).toContain('1,025')
    expect(wrapper.text()).toContain('700')
    await wrapper.setProps({ phase: EVENT_PHASE.OPEN, now: OPEN_AT })
    expect(wrapper.find('button').exists()).toBe(false)
    expect(wrapper.get('[role="timer"]').exists()).toBe(true)
    expect(random).not.toHaveBeenCalled()
    await resize(1025, 700)
    expect(wrapper.findAll('button')).toHaveLength(1)
  })

  it('한 축만 작아져도 버튼을 제거하고 창을 복원하면 같은 위치를 쓴다', async () => {
    const random = vi.spyOn(Math, 'random').mockReturnValueOnce(0.1).mockReturnValueOnce(0.9)
    const wrapper = render(EVENT_PHASE.OPEN, OPEN_AT)
    const first = wrapper.get('button').element
    await resize(1024, 900)
    expect(wrapper.find('button').exists()).toBe(false)
    expect(wrapper.find('.fixed').exists()).toBe(false)
    await resize(1280, 699)
    expect(wrapper.find('button').exists()).toBe(false)
    await resize(1440, 900)
    expect(wrapper.get('button').element).not.toBe(first)
    expect(random).toHaveBeenCalledTimes(2)
  })

  it('메뉴가 화면을 덮어도 가로와 세로 위치를 한 번씩 뽑고 재입고 때도 유지한다', async () => {
    const random = vi.spyOn(Math, 'random').mockReturnValue(0.95)
    const menu = document.createElement('header')
    document.body.append(menu)
    vi.spyOn(menu, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 1440, 900))
    try {
      const wrapper = render(EVENT_PHASE.OPEN, OPEN_AT)
      expect(wrapper.find('.fixed button').exists()).toBe(true)
      expect(random).toHaveBeenCalledTimes(2)
      await wrapper.setProps({ now: OPEN_AT + 1000 })
      await wrapper.setProps({ phase: EVENT_PHASE.ALL_RESERVED })
      expect(wrapper.find('.fixed').exists()).toBe(false)
      await wrapper.setProps({ phase: EVENT_PHASE.OPEN })
      expect(wrapper.find('.fixed button').exists()).toBe(true)
      expect(random).toHaveBeenCalledTimes(2)
      await wrapper.setProps({ event: { ...event, eventId: 'event-2' } })
      expect(random).toHaveBeenCalledTimes(4)
    } finally {
      menu.remove()
    }
  })

  it('작은 창에서도 품절과 마감을 안내하고 창을 넓히라는 문구는 지운다', async () => {
    await resize(1024, 700)
    const wrapper = render(EVENT_PHASE.SOLD_OUT, OPEN_AT, '아메리카노')
    expect(wrapper.find('button').exists()).toBe(false)
    expect(wrapper.text()).toContain('모두 팔렸어요')
    await wrapper.setProps({ phase: EVENT_PHASE.CLOSED, now: event.closeAt })
    expect(wrapper.text()).toContain('이벤트가 끝났어요')
    expect(wrapper.text()).not.toContain('1,025')
  })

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

  it('모두 결제 중: 상품 이름과 마감까지 남은 시간은 그대로 두고, 다시 살 수 있다고 알린다', () => {
    const wrapper = render(EVENT_PHASE.ALL_RESERVED, OPEN_AT, '아메리카노')
    expect(wrapper.get('h2').text()).toBe('아메리카노')
    expect(wrapper.text()).toContain('마감까지 남은 시간')
    expect(wrapper.text()).toContain('결제되지 않은 수량이 나오면 다시 살 수 있어요.')
    expect(render(EVENT_PHASE.ALL_RESERVED, OPEN_AT).get('h2').text()).toBe('모두 결제 중이에요')
  })

  it('품절: 카운트다운과 다시 살 수 있다는 안내가 없다', () => {
    const wrapper = render(EVENT_PHASE.SOLD_OUT, OPEN_AT, '아메리카노')
    expect(wrapper.get('h2').text()).toBe('아메리카노')
    expect(wrapper.find('[role="timer"]').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('다시 살 수 있어요')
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
