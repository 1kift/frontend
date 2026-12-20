import { useInfiniteQuery, useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'
import { getChatSanctions, getSanctionEvidence } from './chat.api'

// 다른 계정으로 다시 들어올 때 직전 관리자의 목록이나 원문을 재사용하지 않는다.
const privateQuery = { gcTime: 0, retry: false }

export function useSanctionsQuery(session, enabled) {
  return useInfiniteQuery({
    ...privateQuery,
    queryKey: ['chat', 'sanctions', session],
    enabled,
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) => getChatSanctions(pageParam, signal),
    getNextPageParam: (last) => last.hasNext ? last.page + 1 : undefined,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
}

export function useEvidenceQuery(session, selected) {
  return useQuery({
    ...privateQuery,
    queryKey: ['chat', 'evidence', session, computed(() => selected.value?.id)],
    enabled: computed(() => Boolean(selected.value)),
    queryFn: ({ signal }) => getSanctionEvidence(selected.value, signal),
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
}
