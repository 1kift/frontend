// @vitest-environment jsdom
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { mount } from '@vue/test-utils'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, ref } from 'vue'
import { server } from '@/mocks/server'
import { setUnauthorizedHandler } from '@/shared/api/http'
import { EVENT_PHASE } from '../model/event.model'
import { useUpcomingEvent } from './useUpcomingEvent'

const OPEN_AT = Date.UTC(2026, 11, 4, 3, 0) // 서울 12:00
const CLOSE_AT = OPEN_AT + 60_000
const FIRST = { eventId: 'first', price: 1000, openAt: '2026-12-04T12:00:00', closeAt: '2026-12-04T12:01:00' }
const SECOND = { eventId: 'second', price: 1000, openAt: '2026-12-04T13:00:00', closeAt: '2026-12-04T13:30:00' }

let wrapper

function setup(options) {
  let result
  const Host = defineComponent({
    setup() {
      result = useUpcomingEvent(options)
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

describe('useUpcomingEvent의 상품 이름', () => {
  /** 이벤트 결과 응답. 요청한 eventId를 차례로 모은다. */
  function respondResult() {
    const requested = []
    server.use(
      http.get('*/api/v1/events/:eventId/result', ({ params }) => {
        requested.push(params.eventId)
        return HttpResponse.json({
          success: true,
          data: {
            eventId: params.eventId,
            productName: `상품 ${params.eventId}`,
            price: 1000,
            totalStock: 10,
            remainingStock: 10,
            winners: [],
          },
        })
      }),
    )
    return requested
  }

  it('로그인하면 오픈 전에 한 번만 불러온다. 오픈 순간에는 다시 묻지 않는다', async () => {
    vi.setSystemTime(OPEN_AT - 5_000)
    respondInOrder(FIRST)
    const requested = respondResult()
    const { phase, productName } = setup({ loggedIn: ref(true) })
    await vi.waitFor(() => expect(productName.value).toBe('상품 first'))
    expect(phase.value).toBe(EVENT_PHASE.SCHEDULED)

    await vi.advanceTimersByTimeAsync(6_000)
    expect(phase.value).toBe(EVENT_PHASE.OPEN)
    expect(requested).toEqual(['first'])
  })

  it('로그인하지 않으면 부르지 않는다. 로그인하면 부르고, 로그아웃하면 다시 숨긴다', async () => {
    vi.setSystemTime(OPEN_AT)
    respondInOrder(FIRST)
    const requested = respondResult()
    const loggedIn = ref(false)
    const { event, productName } = setup({ loggedIn })
    await vi.waitFor(() => expect(event.value?.eventId).toBe('first'))
    await vi.advanceTimersByTimeAsync(1_000)
    expect(productName.value).toBeNull()
    expect(requested).toEqual([])

    loggedIn.value = true
    await vi.waitFor(() => expect(productName.value).toBe('상품 first'))
    loggedIn.value = false
    expect(productName.value).toBeNull()
  })

  it('로그인이 만료됐어도(401) 로그인 화면으로 보내지 않고, 이벤트는 그대로 보여 준다', async () => {
    const onUnauthorized = vi.fn()
    setUnauthorizedHandler(onUnauthorized)
    vi.setSystemTime(OPEN_AT)
    respondInOrder(FIRST)
    let count = 0
    server.use(
      http.get('*/api/v1/events/:eventId/result', () => {
        count += 1
        return HttpResponse.json(
          { success: false, error: { code: 'TOKEN_EXPIRED', message: '', errors: [] } },
          { status: 401 },
        )
      }),
    )
    const { event, productName, errorMessage } = setup({ loggedIn: ref(true) })
    await vi.waitFor(() => expect(count).toBe(1))
    await vi.advanceTimersByTimeAsync(5_000)
    expect(count).toBe(1)
    expect(onUnauthorized).not.toHaveBeenCalled()
    expect(event.value.eventId).toBe('first')
    expect(productName.value).toBeNull()
    expect(errorMessage.value).toBeNull()
    setUnauthorizedHandler(() => {})
  })
})

describe('useUpcomingEvent의 수량', () => {
  const winner = { nickname: '회원', wonAt: '2026-12-04T12:00:01', mine: false }
  const RESERVED = { remainingStock: 0, winners: [winner] }
  const RESTORED = { remainingStock: 1, winners: [winner] }
  const SOLD_OUT = { remainingStock: 0, winners: [winner, winner] }

  /** 결과 응답을 차례로 준다 (전체 수량 2개). 마지막 응답은 계속 반복한다. */
  function respondStocks(...stocks) {
    const counter = { count: 0 }
    server.use(
      http.get('*/api/v1/events/:eventId/result', ({ params }) => {
        const stock = stocks[Math.min(counter.count, stocks.length - 1)]
        counter.count += 1
        const data = { eventId: params.eventId, productName: '아메리카노', price: 1000, totalStock: 2, ...stock }
        return HttpResponse.json({ success: true, data })
      }),
    )
    return counter
  }

  beforeEach(() => {
    vi.setSystemTime(OPEN_AT)
    respondInOrder({ ...FIRST, closeAt: '2026-12-04T12:30:00' })
  })

  it('모두 결제 중이다가 수량이 돌아오면 다시 진행 중이 되고, 품절이 확정되면 더 묻지 않는다', async () => {
    const counter = respondStocks(RESERVED, RESTORED, SOLD_OUT)
    const { phase } = setup({ loggedIn: ref(true) })
    await vi.waitFor(() => expect(phase.value).toBe(EVENT_PHASE.ALL_RESERVED))

    // 간격이 10~15초라 15초마다 한 번씩만 다시 묻는다
    await vi.advanceTimersByTimeAsync(15_000)
    await vi.waitFor(() => expect(phase.value).toBe(EVENT_PHASE.OPEN))
    await vi.advanceTimersByTimeAsync(15_000)
    await vi.waitFor(() => expect(phase.value).toBe(EVENT_PHASE.SOLD_OUT))

    await vi.advanceTimersByTimeAsync(60_000)
    expect(counter.count).toBe(3)
  })

  it('refreshStock은 기다리지 않고 바로 다시 불러온다', async () => {
    respondStocks(RESTORED, RESERVED)
    const { phase, productName, refreshStock } = setup({ loggedIn: ref(true) })
    await vi.waitFor(() => expect(productName.value).toBe('아메리카노'))
    expect(phase.value).toBe(EVENT_PHASE.OPEN)
    refreshStock()
    await vi.waitFor(() => expect(phase.value).toBe(EVENT_PHASE.ALL_RESERVED))
  })

  it('로그인하지 않으면 수량을 몰라서 진행 중으로 두고, refreshStock도 묻지 않는다', async () => {
    const counter = respondStocks(RESERVED)
    const { phase, refreshStock } = setup()
    await vi.waitFor(() => expect(phase.value).toBe(EVENT_PHASE.OPEN))
    refreshStock()
    await vi.advanceTimersByTimeAsync(20_000)
    expect(phase.value).toBe(EVENT_PHASE.OPEN)
    expect(counter.count).toBe(0)
  })

  it('로그인이 만료되면(401) 진행 중이어도 되풀이해서 묻지 않는다', async () => {
    let count = 0
    server.use(
      http.get('*/api/v1/events/:eventId/result', () => {
        count += 1
        return HttpResponse.json(
          { success: false, error: { code: 'TOKEN_EXPIRED', message: '', errors: [] } },
          { status: 401 },
        )
      }),
    )
    setup({ loggedIn: ref(true) })
    await vi.waitFor(() => expect(count).toBe(1))
    await vi.advanceTimersByTimeAsync(60_000)
    expect(count).toBe(1)
  })
})
