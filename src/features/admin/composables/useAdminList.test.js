import { describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { ApiError } from '@/shared/api/errors'
import { useAdminList } from './useAdminList'

/** vue-query 무한 조회 결과 중 useAdminList가 쓰는 것 */
const fakeQuery = () => ({
  data: ref(undefined),
  error: ref(null),
  isLoading: ref(true),
  hasNextPage: ref(false),
  isFetchingNextPage: ref(false),
  isFetchNextPageError: ref(false),
  fetchNextPage: vi.fn(),
  refetch: vi.fn(),
})

describe('useAdminList', () => {
  it('아직 불러오지 않았으면 null이고, 비어 있으면 빈 배열이다', () => {
    const query = fakeQuery()
    const list = useAdminList(query)
    expect([list.items, list.loading]).toEqual([null, true])
    query.data.value = []
    query.isLoading.value = false
    expect([list.items, list.loading]).toEqual([[], false])
  })

  it('실패하면 문구를 준다. 다음 페이지를 못 불러왔으면 그 페이지부터, 아니면 처음부터 다시 불러온다', () => {
    const query = fakeQuery()
    const list = useAdminList(query, (error) => `문구: ${error.code}`)
    expect(list.errorMessage).toBeNull()
    query.error.value = new ApiError({ code: 'INTERNAL_ERROR', status: 500 })
    expect(list.errorMessage).toBe('문구: INTERNAL_ERROR')
    list.retry()
    expect(query.refetch).toHaveBeenCalledOnce()
    query.isFetchNextPageError.value = true
    list.retry()
    expect(query.fetchNextPage).toHaveBeenCalledOnce()
    expect(query.refetch).toHaveBeenCalledOnce()
  })

  it('다음 페이지를 불러오는 중에는 다시 부르지 않는다', () => {
    const query = fakeQuery()
    const list = useAdminList(query)
    list.loadMore()
    expect(query.fetchNextPage).not.toHaveBeenCalled()
    query.hasNextPage.value = true
    list.loadMore()
    query.isFetchingNextPage.value = true
    list.loadMore()
    expect(query.fetchNextPage).toHaveBeenCalledOnce()
  })
})
