// 관리자 목록 하나의 화면 상태. 네 화면이 같은 모양으로 쓰고, 페이지가 AdminList에 그대로 넘긴다.
import { computed, reactive } from 'vue'
import { adminLoadErrorMessage } from '../model/admin.model'

/**
 * @param query vue-query 무한 조회 결과 (data는 배열). event의 useEventListQuery도 같은 모양이다
 * @param toErrorMessage 오류 → 화면 문구
 * @returns reactive { items: 배열 | null(아직 없음), loading, errorMessage, hasNext, loadingMore, loadMore, retry }
 */
export function useAdminList(query, toErrorMessage = adminLoadErrorMessage) {
  function loadMore() {
    if (query.hasNextPage.value && !query.isFetchingNextPage.value) query.fetchNextPage()
  }

  /** 다음 페이지를 못 불러왔으면 그 페이지부터, 아니면 처음부터 다시 불러온다. */
  function retry() {
    if (query.isFetchNextPageError.value) query.fetchNextPage()
    else query.refetch()
  }

  return reactive({
    items: computed(() => query.data.value ?? null),
    loading: computed(() => query.isLoading.value),
    errorMessage: computed(() => (query.error.value ? toErrorMessage(query.error.value) : null)),
    hasNext: computed(() => query.hasNextPage.value),
    loadingMore: computed(() => query.isFetchingNextPage.value),
    loadMore,
    retry,
  })
}
