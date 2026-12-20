// 회원 관리 화면: 이름 검색, 탈퇴 여부로 거르기, 목록. 조회만 한다 (ADR-020)
import { computed, ref } from 'vue'
import { useAdminMemberListQuery } from '../api/admin.queries'
import { emptyMemberSearch, memberEmptyMessage, toMemberFilters } from '../model/admin.model'
import { useAdminList } from './useAdminList'

/** @param {{ enabled: Ref<boolean> }} options 관리자인지 (useAdminAccess의 isAdmin) */
export function useAdminMembers({ enabled }) {
  const search = ref(emptyMemberSearch())
  const applied = ref(toMemberFilters(search.value))
  const list = useAdminList(useAdminMemberListQuery(applied, { enabled }))
  const emptyMessage = computed(() => memberEmptyMessage(applied.value))

  function submitSearch() {
    applied.value = toMemberFilters(search.value)
  }

  return { search, submitSearch, list, emptyMessage }
}
