import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope } from 'vue'
import { computeOffset, serverNow, setServerOffset, useServerNow } from './server-time'

describe('server-time', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(1_000_000)
  })
  afterEach(() => {
    setServerOffset(0)
    vi.useRealTimers()
  })

  it('오프셋이 없으면 기기 시각을 그대로 쓴다', () => {
    expect(serverNow()).toBe(1_000_000)
  })

  it('오프셋만큼 더한 시각을 돌려준다', () => {
    setServerOffset(2_500)
    expect(serverNow()).toBe(1_002_500)
  })

  it('왕복 시간의 절반을 보정해 오프셋을 계산한다', () => {
    // 기기 시각 1000에 요청, 1200에 응답. 서버는 중간(1100)에 5100이라고 답했다.
    expect(computeOffset({ serverTime: 5_100, requestedAt: 1_000, receivedAt: 1_200 })).toBe(4_000)
  })

  it('useServerNow는 1초마다 serverNow를 다시 읽고, scope가 끝나면 멈춘다', () => {
    const scope = effectScope()
    const now = scope.run(() => useServerNow())
    expect(now.value).toBe(1_000_000)
    vi.advanceTimersByTime(1_000)
    expect(now.value).toBe(1_001_000)
    scope.stop()
    vi.advanceTimersByTime(3_000)
    expect(now.value).toBe(1_001_000)
  })
})
