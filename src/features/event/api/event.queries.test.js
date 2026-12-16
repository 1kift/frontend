// @vitest-environment jsdom
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { mount } from '@vue/test-utils'
import { http, HttpResponse } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import { defineComponent } from 'vue'
import { server } from '@/mocks/server'
import { useEventListQuery, useUpcomingEventQuery } from './event.queries'

/** 컴포넌트 안에서 쿼리를 부른다 (VueQueryPlugin이 필요하다). */
function setup(useQueryHook) {
  let query
  const Host = defineComponent({
    setup() {
      query = useQueryHook()
      return () => null
    },
  })
  mount(Host, { global: { plugins: [[VueQueryPlugin, { queryClient: new QueryClient() }]] } })
  return query
}

const toResponse = (eventId) => ({
  eventId,
  price: 1000,
  openAt: '2026-12-04T12:00:00',
  closeAt: '2026-12-04T12:30:00',
  status: 'OPEN',
})

describe('useUpcomingEventQuery', () => {
  it('열릴 이벤트가 없는 것은 오류가 아니라 null이다', async () => {
    server.use(http.get('*/api/v1/events/upcoming', () => HttpResponse.json({ success: true })))
    const query = setup(useUpcomingEventQuery)
    await vi.waitFor(() => expect(query.isSuccess.value).toBe(true))
    expect(query.data.value).toBeNull()
  })
})

describe('useEventListQuery', () => {
  it('다음 페이지를 이어 붙이고, 마지막 페이지면 더 없다고 알린다', async () => {
    server.use(
      http.get('*/api/v1/events', ({ request }) => {
        const page = Number(new URL(request.url).searchParams.get('page'))
        return HttpResponse.json({
          success: true,
          data: { content: [toResponse(`event-${page}`)], page, hasNext: page === 0 },
        })
      }),
    )
    const query = setup(useEventListQuery)
    await vi.waitFor(() => expect(query.data.value).toHaveLength(1))
    expect(query.hasNextPage.value).toBe(true)

    await query.fetchNextPage()
    await vi.waitFor(() => expect(query.data.value.map((event) => event.eventId)).toEqual(['event-0', 'event-1']))
    expect(query.hasNextPage.value).toBe(false)
  })
})
