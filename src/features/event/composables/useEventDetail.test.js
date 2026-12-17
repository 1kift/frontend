// @vitest-environment jsdom
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { mount } from '@vue/test-utils'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent } from 'vue'
import { server } from '@/mocks/server'
import { EVENT_PHASE } from '../model/event.model'
import { useEventDetail } from './useEventDetail'

const OPEN_AT = Date.UTC(2026, 11, 4, 3, 0) // 서울 12:00
const CLOSE_AT = OPEN_AT + 60_000
const SCHEDULE = { eventId: 'first', price: 1000, openAt: '2026-12-04T12:00:00', closeAt: '2026-12-04T12:01:00' }
const RESULT = {
  eventId: 'first',
  productName: '아메리카노',
  price: 1000,
  totalStock: 10,
  remainingStock: 10,
  winners: [],
}

let wrapper

function setup(eventId = 'first') {
  let result
  const Host = defineComponent({
    setup() {
      result = useEventDetail(() => eventId)
      return () => null
    },
  })
  const queryClient = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } })
  wrapper = mount(Host, { global: { plugins: [[VueQueryPlugin, { queryClient }]] } })
  return result
}

function failure(status, code) {
  return HttpResponse.json({ success: false, error: { code, message: '', errors: [] } }, { status })
}

/** 결과 API를 부를 때마다 남은 수량이 하나씩 준다. */
function respond() {
  const counter = { result: 0, list: 0 }
  server.use(
    http.get('*/api/v1/events', () => {
      counter.list += 1
      return HttpResponse.json({ success: true, data: { content: [SCHEDULE], page: 0, hasNext: false } })
    }),
    http.get('*/api/v1/events/:eventId/result', () => {
      counter.result += 1
      return HttpResponse.json({ success: true, data: { ...RESULT, remainingStock: 11 - counter.result } })
    }),
  )
  return counter
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
})
afterEach(() => {
  wrapper?.unmount()
  vi.useRealTimers()
})

describe('useEventDetail', () => {
  it('결과와 목록의 시각을 합쳐 이벤트 한 건과 단계를 준다', async () => {
    vi.setSystemTime(OPEN_AT - 5_000)
    respond()
    const { event, phase, loading, errorMessage } = setup()
    expect(loading.value).toBe(true)
    expect(event.value).toBeNull()
    expect(phase.value).toBeNull()
    await vi.waitFor(() => expect(event.value).not.toBeNull())
    expect(event.value).toEqual({ ...RESULT, openAt: OPEN_AT, closeAt: CLOSE_AT })
    expect(phase.value).toBe(EVENT_PHASE.SCHEDULED)
    expect(loading.value).toBe(false)
    expect(errorMessage.value).toBeNull()
  })

  it('오픈 전에는 다시 묻지 않고, 진행 중에는 수량을 가끔 다시 불러온다', async () => {
    vi.setSystemTime(OPEN_AT - 20_000)
    const counter = respond()
    const { event, phase } = setup()
    await vi.waitFor(() => expect(event.value).not.toBeNull())
    await vi.advanceTimersByTimeAsync(18_000)
    expect(counter.result).toBe(1)

    await vi.advanceTimersByTimeAsync(20_000)
    expect(phase.value).toBe(EVENT_PHASE.OPEN)
    await vi.waitFor(() => expect(event.value.remainingStock).toBeLessThan(10))
    expect(counter.list).toBe(1) // 시각은 다시 부르지 않는다
  })

  it('마감되고 2분이 지나면 더 묻지 않는다', async () => {
    vi.setSystemTime(CLOSE_AT + 115_000)
    const counter = respond()
    const { event, phase } = setup()
    await vi.waitFor(() => expect(event.value).not.toBeNull())
    expect(phase.value).toBe(EVENT_PHASE.CLOSED)
    await vi.advanceTimersByTimeAsync(60_000)
    expect(counter.result).toBe(1)
  })

  it('없는 이벤트면 다시 묻지 않고 알린다', async () => {
    respond()
    let count = 0
    server.use(
      http.get('*/api/v1/events/:eventId/result', () => {
        count += 1
        return failure(404, 'EVENT_NOT_FOUND')
      }),
    )
    const { event, loading, notFound, errorMessage } = setup()
    await vi.waitFor(() => expect(notFound.value).toBe(true))
    expect(errorMessage.value).toBe('이벤트를 찾을 수 없어요. 이벤트 목록에서 다시 골라 주세요.')
    expect(event.value).toBeNull()
    expect(loading.value).toBe(false)
    expect(count).toBe(1)
  })

  it('한쪽만 실패해도 오류를 알리고, retry는 실패한 쪽만 다시 불러온다', async () => {
    vi.setSystemTime(OPEN_AT - 5_000)
    const counter = respond()
    let failing = true
    server.use(
      http.get('*/api/v1/events', () => (failing ? failure(500, 'INTERNAL_ERROR') : undefined)), // undefined면 respond()가 답한다
    )
    const { event, notFound, errorMessage, retry } = setup()
    await vi.waitFor(() => expect(errorMessage.value).toBe('이벤트를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'))
    expect(notFound.value).toBe(false)

    failing = false
    retry()
    await vi.waitFor(() => expect(event.value).not.toBeNull())
    expect(errorMessage.value).toBeNull()
    expect(counter).toEqual({ result: 1, list: 1 })
  })
})
