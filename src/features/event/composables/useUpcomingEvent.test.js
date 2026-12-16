// @vitest-environment jsdom
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { mount } from '@vue/test-utils'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent } from 'vue'
import { server } from '@/mocks/server'
import { EVENT_PHASE } from '../model/event.model'
import { useUpcomingEvent } from './useUpcomingEvent'

const OPEN_AT = Date.UTC(2026, 11, 4, 3, 0) // 서울 12:00
const CLOSE_AT = OPEN_AT + 60_000
const FIRST = { eventId: 'first', price: 1000, openAt: '2026-12-04T12:00:00', closeAt: '2026-12-04T12:01:00' }
const SECOND = { eventId: 'second', price: 1000, openAt: '2026-12-04T13:00:00', closeAt: '2026-12-04T13:30:00' }

let wrapper

function setup() {
  let result
  const Host = defineComponent({
    setup() {
      result = useUpcomingEvent()
      return () => null
    },
  })
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  wrapper = mount(Host, { global: { plugins: [[VueQueryPlugin, { queryClient }]] } })
  return result
}

/** 응답을 차례로 준다. 마지막 응답은 계속 반복한다. */
function respondInOrder(...responses) {
  const counter = { count: 0 }
  server.use(
    http.get('*/api/v1/events/upcoming', () => {
      const data = responses[Math.min(counter.count, responses.length - 1)]
      counter.count += 1
      return HttpResponse.json(data ? { success: true, data } : { success: true })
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

describe('useUpcomingEvent', () => {
  it('오픈 시각이 되면 다시 불러오지 않고도 진행 중으로 바뀐다', async () => {
    vi.setSystemTime(OPEN_AT - 5_000)
    const counter = respondInOrder(FIRST)
    const { event, phase, loading } = setup()
    expect(loading.value).toBe(true)
    expect(phase.value).toBeNull()
    await vi.waitFor(() => expect(event.value?.eventId).toBe('first'))
    expect(loading.value).toBe(false)
    expect(phase.value).toBe(EVENT_PHASE.SCHEDULED)

    await vi.advanceTimersByTimeAsync(6_000)
    expect(phase.value).toBe(EVENT_PHASE.OPEN)
    expect(counter.count).toBe(1)
  })

  it('마감되면 다음 이벤트를 불러온다. 서버가 아직 같은 이벤트를 주면 잠시 뒤 다시 묻는다', async () => {
    vi.setSystemTime(CLOSE_AT - 2_000)
    const counter = respondInOrder(FIRST, FIRST, SECOND)
    const { event, phase } = setup()
    await vi.waitFor(() => expect(phase.value).toBe(EVENT_PHASE.OPEN))

    await vi.advanceTimersByTimeAsync(3_000)
    expect(phase.value).toBe(EVENT_PHASE.CLOSED)
    expect(counter.count).toBe(1) // 모두가 한꺼번에 묻지 않게 조금 기다린다

    await vi.advanceTimersByTimeAsync(25_000)
    await vi.waitFor(() => expect(event.value.eventId).toBe('second'))
    expect(phase.value).toBe(EVENT_PHASE.SCHEDULED)
    expect(counter.count).toBe(3)
  })

  it('열릴 이벤트가 없으면 event와 phase가 null이고 오류가 아니다', async () => {
    respondInOrder(null)
    const { event, phase, loading, errorMessage } = setup()
    await vi.waitFor(() => expect(loading.value).toBe(false))
    expect(event.value).toBeNull()
    expect(phase.value).toBeNull()
    expect(errorMessage.value).toBeNull()
  })

  it('불러오지 못하면 문구를 주고, retry로 다시 불러온다', async () => {
    server.use(
      http.get(
        '*/api/v1/events/upcoming',
        () =>
          HttpResponse.json(
            { success: false, error: { code: 'INTERNAL_ERROR', message: '', errors: [] } },
            { status: 500 },
          ),
        { once: true },
      ),
    )
    const { event, errorMessage, retry } = setup()
    await vi.waitFor(() => expect(errorMessage.value).toBe('이벤트를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'))
    respondInOrder(FIRST)
    retry()
    await vi.waitFor(() => expect(event.value?.eventId).toBe('first'))
    expect(errorMessage.value).toBeNull()
  })
})
