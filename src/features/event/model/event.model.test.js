import { describe, expect, it } from 'vitest'
import { ApiError, CLIENT_ERROR_CODE } from '@/shared/api/errors'
import {
  EVENT_PHASE,
  eventErrorMessage,
  eventPhaseLabel,
  formatEventPeriod,
  getCountdownParts,
  getEventPhase,
  canShowPurchase,
  isEventNotFound,
  isEventResultChanging,
} from './event.model'

describe('event.model', () => {
  it.each([
    [390, 844, false],
    [1024, 900, false],
    [1025, 699, false],
    [1025, 700, true],
    [1440, 699, false],
    [1440, 900, true],
  ])('창이 %d × %d일 때 구매 버튼을 표시할 수 있는가', (width, height, allowed) => {
    expect(canShowPurchase(width, height)).toBe(allowed)
  })

  it('단계 값은 팀 계약과 같다 (docs/ARCHITECTURE.md 3-1)', () => {
    expect(EVENT_PHASE).toEqual({
      SCHEDULED: 'scheduled',
      OPEN: 'open',
      ALL_RESERVED: 'allReserved',
      SOLD_OUT: 'soldOut',
      CLOSED: 'closed',
    })
    expect(Object.isFrozen(EVENT_PHASE)).toBe(true)
  })

  it.each([
    ['오픈 직전', 999, EVENT_PHASE.SCHEDULED],
    ['오픈 순간', 1_000, EVENT_PHASE.OPEN],
    ['마감 직전', 1_999, EVENT_PHASE.OPEN],
    ['마감 순간', 2_000, EVENT_PHASE.CLOSED],
  ])('%s (백엔드와 같은 기준: openAt <= now < closeAt)', (_, now, phase) => {
    expect(getEventPhase({ openAt: 1_000, closeAt: 2_000 }, now)).toBe(phase)
  })

  describe('수량을 알 때의 단계', () => {
    const withStock = (remainingStock, paidCount) => ({
      openAt: 1_000,
      closeAt: 2_000,
      totalStock: 2,
      remainingStock,
      winners: Array.from({ length: paidCount }, () => ({ nickname: '회원', mine: false })),
    })

    it.each([
      ['남은 수량이 있음', 1, 1, EVENT_PHASE.OPEN],
      ['모두 선점, 결제한 사람 없음', 0, 0, EVENT_PHASE.ALL_RESERVED],
      ['모두 선점, 일부만 결제', 0, 1, EVENT_PHASE.ALL_RESERVED],
      ['모두 결제 완료', 0, 2, EVENT_PHASE.SOLD_OUT],
    ])('%s', (_, remainingStock, paidCount, phase) => {
      expect(getEventPhase(withStock(remainingStock, paidCount), 1_500)).toBe(phase)
    })

    it('오픈 전과 마감 뒤에는 수량과 상관없이 시각으로 정한다', () => {
      expect(getEventPhase(withStock(0, 2), 999)).toBe(EVENT_PHASE.SCHEDULED)
      expect(getEventPhase(withStock(0, 2), 2_000)).toBe(EVENT_PHASE.CLOSED)
    })
  })

  it('화면에 보여 줄 단계 이름', () => {
    expect(Object.values(EVENT_PHASE).map(eventPhaseLabel)).toEqual(['예정', '진행 중', '결제 대기', '품절', '마감'])
  })

  it('기간은 같은 날이면 날짜를 한 번만, 다른 날이면 둘 다 쓴다 (서울 기준)', () => {
    const openAt = Date.UTC(2026, 11, 4, 3, 0) // 서울 12/4 12:00
    expect(formatEventPeriod({ openAt, closeAt: openAt + 30 * 60_000 })).toBe('12월 4일 12:00 ~ 12:30')
    expect(formatEventPeriod({ openAt, closeAt: openAt + 24 * 60 * 60_000 })).toBe('12월 4일 12:00 ~ 12월 5일 12:00')
  })

  it.each([
    [30_000, ['00', '00', '30']],
    [29_001, ['00', '00', '30']], // 조금이라도 남았으면 올림한다
    [3_725_000, ['01', '02', '05']],
    [50 * 60 * 60_000, ['50', '00', '00']], // 하루가 넘으면 시간으로 센다
    [0, ['00', '00', '00']],
    [-5_000, ['00', '00', '00']],
  ])('카운트다운 %ims → 시간·분·초', (ms, [hours, minutes, seconds]) => {
    expect(getCountdownParts(ms)).toEqual({ hours, minutes, seconds })
  })

  it('불러오기 실패 문구', () => {
    const unknown = '이벤트를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
    expect(eventErrorMessage(new ApiError({ status: 0, code: CLIENT_ERROR_CODE.NETWORK_ERROR }))).toBe(
      '네트워크 연결을 확인해 주세요.',
    )
    expect(eventErrorMessage(new ApiError({ status: 500, code: 'INTERNAL_ERROR' }))).toBe(unknown)
    expect(eventErrorMessage(new Error('?'))).toBe(unknown)
  })

  it.each([
    [404, 'EVENT_NOT_FOUND'],
    [400, 'INVALID_INPUT'], // 주소의 eventId가 UUID가 아님
  ])('없는 이벤트(%i)는 다시 시도하지 않고 다른 이벤트를 고르게 안내한다', (status, code) => {
    const error = new ApiError({ status, code })
    expect(isEventNotFound(error)).toBe(true)
    expect(eventErrorMessage(error)).toBe('이벤트를 찾을 수 없어요. 이벤트 목록에서 다시 골라 주세요.')
  })

  it('그 밖의 실패는 없는 이벤트가 아니다', () => {
    expect(isEventNotFound(new ApiError({ status: 500, code: 'INTERNAL_ERROR' }))).toBe(false)
    expect(isEventNotFound(null)).toBe(false)
  })

  it.each([
    ['오픈 전', 999, false],
    ['진행 중', 1_000, true],
    ['마감 직후 (남은 결제가 끝날 수 있다)', 2_000, true],
    ['마감 2분 뒤', 2_000 + 120_000, false],
  ])('수량과 당첨자가 바뀔 수 있는 때: %s', (_, now, expected) => {
    expect(isEventResultChanging({ openAt: 1_000, closeAt: 2_000 }, now)).toBe(expected)
  })
})
