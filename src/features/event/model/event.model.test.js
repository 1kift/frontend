import { describe, expect, it } from 'vitest'
import { ApiError, CLIENT_ERROR_CODE } from '@/shared/api/errors'
import { EVENT_PHASE, eventErrorMessage, getEventPhase } from './event.model'

describe('event.model', () => {
  it('단계 값은 팀 계약과 같다 (docs/ARCHITECTURE.md 3-1)', () => {
    expect(EVENT_PHASE).toEqual({ SCHEDULED: 'scheduled', OPEN: 'open', SOLD_OUT: 'soldOut', CLOSED: 'closed' })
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

  it('불러오기 실패 문구', () => {
    const unknown = '이벤트를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
    expect(eventErrorMessage(new ApiError({ status: 0, code: CLIENT_ERROR_CODE.NETWORK_ERROR }))).toBe(
      '네트워크 연결을 확인해 주세요.',
    )
    expect(eventErrorMessage(new ApiError({ status: 500, code: 'INTERNAL_ERROR' }))).toBe(unknown)
    expect(eventErrorMessage(new Error('?'))).toBe(unknown)
  })
})
