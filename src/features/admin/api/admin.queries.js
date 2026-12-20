// 관리자 조회와 변경. 조회는 관리자인 것을 확인한 뒤에만 부르도록 enabled를 반드시 받는다 (ADR-020).
// 쿼리 키: ['admin', 'products' | 'events' | 'members' | 'chats', ...]
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, toValue } from 'vue'
import {
  banChat,
  createEvent,
  createProduct,
  deleteEvent,
  deleteProduct,
  getAllProducts,
  getEvent,
  getMembers,
  getProduct,
  getProducts,
  getRecentChats,
  hideChat,
  restoreProduct,
  revokeSanction,
  updateEvent,
  updateProduct,
  warnChat,
} from './admin.api'

const RETRY_COUNT = 2

const adminQuery = {
  // 화면을 떠나면 바로 버린다. 같은 탭에서 다른 사람이 로그인했을 때 회원 정보 같은 관리자용 값이 남으면 안 된다.
  gcTime: 0,
  // 권한 없음, 없는 상품처럼 요청이 잘못된 경우(4xx)는 다시 불러도 같다.
  retry: (failureCount, error) => !(error.status >= 400 && error.status < 500) && failureCount < RETRY_COUNT,
}

/** 페이지로 나뉜 목록. data는 배열이고, 페이지를 넘기는 사이 밀려 두 번 온 줄은 한 번만 남긴다. */
function useAdminListQuery({ kind, idKey, filters, enabled, fetchPage }) {
  return useInfiniteQuery({
    ...adminQuery,
    queryKey: ['admin', kind, 'list', computed(() => ({ ...toValue(filters) }))],
    queryFn: ({ pageParam, signal }) => fetchPage({ ...toValue(filters), page: pageParam, signal }),
    initialPageParam: 0,
    getNextPageParam: (lastPage) => (lastPage.hasNext ? lastPage.page + 1 : undefined),
    select: (data) => {
      const items = data.pages.flatMap((page) => page.items)
      return [...new Map(items.map((item) => [item[idKey], item])).values()]
    },
    enabled: computed(() => toValue(enabled)),
  })
}

/** 변경 요청. 자동으로 다시 보내지 않는다 (AGENTS.md CRITICAL). */
function useAdminMutation(mutationFn, kinds) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    retry: 0,
    // 시간 초과처럼 실패로 보여도 서버에는 반영됐을 수 있어서, 성공과 실패 모두 다시 불러온다.
    onSettled: () => {
      for (const kind of kinds) queryClient.invalidateQueries({ queryKey: ['admin', kind] })
    },
  })
}

// ── 상품

/** 상품 목록. filters: { keyword: string, includeDeleted: boolean } (ref, getter, reactive) */
export function useAdminProductListQuery(filters, { enabled }) {
  return useAdminListQuery({ kind: 'products', idKey: 'code', filters, enabled, fetchPage: getProducts })
}

/** 삭제하지 않은 상품 전부. 이벤트에 쓸 상품을 고를 때 쓴다. */
export function useAdminProductOptionsQuery({ enabled }) {
  return useQuery({
    ...adminQuery,
    queryKey: ['admin', 'products', 'options'],
    queryFn: ({ signal }) => getAllProducts({ signal }),
    enabled: computed(() => toValue(enabled)),
  })
}

/** 상품 한 건. 수정 폼을 열 때 지금 재고를 다시 조회한다. code가 null이면 부르지 않는다 (ref나 getter). */
export function useAdminProductQuery(code) {
  return useQuery({
    ...adminQuery,
    queryKey: ['admin', 'products', 'detail', computed(() => toValue(code))],
    queryFn: ({ signal }) => getProduct(toValue(code), { signal }),
    enabled: computed(() => Boolean(toValue(code))),
  })
}

export const useCreateProductMutation = () => useAdminMutation(createProduct, ['products'])
export const useUpdateProductMutation = () => useAdminMutation(updateProduct, ['products'])
export const useDeleteProductMutation = () => useAdminMutation(deleteProduct, ['products'])
export const useRestoreProductMutation = () => useAdminMutation(restoreProduct, ['products'])

// ── 이벤트. 목록은 event의 useEventListQuery를 쓰고, 바꾼 뒤 페이지가 그 refetch를 부른다.

/** 이벤트 한 건 (상품 이름과 재고 포함). eventId가 null이면 부르지 않는다 (ref나 getter). */
export function useAdminEventQuery(eventId) {
  return useQuery({
    ...adminQuery,
    queryKey: ['admin', 'events', 'detail', computed(() => toValue(eventId))],
    queryFn: ({ signal }) => getEvent(toValue(eventId), { signal }),
    enabled: computed(() => Boolean(toValue(eventId))),
  })
}

// 이벤트 재고는 상품 재고에서 옮겨 오므로 상품도 다시 불러온다.
export const useCreateEventMutation = () => useAdminMutation(createEvent, ['events', 'products'])
export const useUpdateEventMutation = () => useAdminMutation(updateEvent, ['events', 'products'])
export const useDeleteEventMutation = () => useAdminMutation(deleteEvent, ['events', 'products'])

// ── 회원

/** 회원 목록. filters: { name: string, withdrawn: boolean | null } (ref, getter, reactive) */
export function useAdminMemberListQuery(filters, { enabled }) {
  return useAdminListQuery({ kind: 'members', idKey: 'email', filters, enabled, fetchPage: getMembers })
}

// ── 채팅. 제재 목록과 원문은 chat의 useChatSanctions를 쓰고, 제재하거나 푼 뒤 페이지가 그 retry를 부른다.

/** 최근 채팅 (오래된 순, 최대 30개) */
export function useAdminChatListQuery({ enabled }) {
  return useQuery({
    ...adminQuery,
    queryKey: ['admin', 'chats', 'list'],
    queryFn: ({ signal }) => getRecentChats({ signal }),
    enabled: computed(() => toValue(enabled)),
    // 저절로 다시 불러오면 누르려던 줄이 밀려 다른 채팅을 제재할 수 있다. chat의 제재 목록과 같게 맞춘다.
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
}

export const useHideChatMutation = () => useAdminMutation(hideChat, ['chats'])
export const useWarnChatMutation = () => useAdminMutation(warnChat, ['chats'])
export const useBanChatMutation = () => useAdminMutation(banChat, ['chats'])
export const useRevokeSanctionMutation = () => useAdminMutation(revokeSanction, ['chats'])
