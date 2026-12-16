import { afterEach, describe, expect, it, vi } from 'vitest'
import { getRetryDelay } from './retry'

describe('getRetryDelay', () => {
  afterEach(() => vi.restoreAllMocks())

  it.each([
    [0, 1_000],
    [1, 2_000],
    [2, 4_000],
  ])('%i번 다시 시도한 뒤의 기준 간격은 %ims다 (두 배씩 늘어난다)', (failureCount, expected) => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5)
    expect(getRetryDelay(failureCount)).toBe(expected)
  })

  it('기준 간격의 0.5배부터 1.5배 사이로 흩는다', () => {
    const random = vi.spyOn(Math, 'random')
    random.mockReturnValue(0)
    expect(getRetryDelay(0)).toBe(500)
    random.mockReturnValue(0.9999)
    expect(getRetryDelay(0)).toBe(1_500)
  })

  it('여러 번 실패해도 30초를 넘지 않는다', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.9999)
    expect(getRetryDelay(20)).toBeGreaterThan(29_000)
    expect(getRetryDelay(20)).toBeLessThanOrEqual(30_000)
  })

  it('최대 간격에 닿아도 계속 흩어진다', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0)
    expect(getRetryDelay(20)).toBe(10_000)
  })
})
