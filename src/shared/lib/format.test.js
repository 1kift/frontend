import { describe, expect, it } from 'vitest'
import { formatClock, formatCount, formatDate, formatKrw, formatRemaining } from './format'

describe('format', () => {
  it('금액은 천 단위 쉼표와 "원"', () => {
    expect(formatKrw(1000)).toBe('1,000원')
    expect(formatKrw(30000)).toBe('30,000원')
    expect(formatKrw(0)).toBe('0원')
  })

  it('수량은 "개"', () => {
    expect(formatCount(3)).toBe('3개')
    expect(formatCount(1200)).toBe('1,200개')
  })

  it('시각은 서울 기준 24시간 "HH:mm"', () => {
    expect(formatClock(Date.UTC(2026, 11, 3, 3, 0))).toBe('12:00') // UTC 03:00 = 서울 12:00
    expect(formatClock(Date.UTC(2026, 11, 3, 15, 5))).toBe('00:05')
  })

  it('날짜는 서울 기준 "M월 D일"', () => {
    expect(formatDate(Date.UTC(2026, 11, 4, 3, 0))).toBe('12월 4일')
    expect(formatDate(Date.UTC(2026, 11, 31, 15, 0))).toBe('1월 1일') // UTC 12/31 15:00 = 서울 1/1 00:00
  })

  it('남은 시간은 분:초, 1시간 이상이면 시:분:초', () => {
    expect(formatRemaining(60_000)).toBe('1:00')
    expect(formatRemaining(59_001)).toBe('1:00')
    expect(formatRemaining(59_000)).toBe('0:59')
    expect(formatRemaining(65_000)).toBe('1:05')
    expect(formatRemaining(3_725_000)).toBe('1:02:05')
  })

  it('남은 시간이 0 이하면 "0:00"', () => {
    expect(formatRemaining(0)).toBe('0:00')
    expect(formatRemaining(-5_000)).toBe('0:00')
  })
})
