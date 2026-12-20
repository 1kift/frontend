// admin: 관리자 화면 네 개 (상품, 이벤트, 회원, 채팅). 범위는 ADR-020
// 바깥에 공개할 것만 여기서 export한다 (docs/ARCHITECTURE.md 3-4). 쓰는 곳은 이 파트의 페이지뿐이다.

// ── 네 화면이 함께 쓰는 틀
//
// useAdminAccess() → { isAdmin, loading, errorMessage, retry }
//   isAdmin: ComputedRef<boolean>  내 정보의 role이 ADMIN인지. 확인하기 전에는 false
//   loading: ComputedRef<boolean>, errorMessage: ComputedRef<string | null>, retry(): void
//
// AdminGuard
//   props: isAdmin (Boolean, required), loading (Boolean, default false), errorMessage (String, default null)
//   emits: ['retry']
//   slots: default (관리자일 때만 그린다. 위에 관리자 메뉴가 붙는다)
export { useAdminAccess } from './composables/useAdminAccess'
export { default as AdminGuard } from './components/AdminGuard.vue'

// ── 상품 관리 (AdminProductsPage.vue)
//
// useAdminProducts({ enabled: isAdmin }) → 검색(search, submitSearch), 목록(list, emptyMessage),
//   등록·수정 폼(editor, openCreate, openEdit), 삭제 확인 창(remove, askRemove),
//   복구(restore, restoringCode, restoreErrorMessage), 방금 끝난 일(notice)
//   list, editor, remove의 모양은 composables/의 useAdminList, useAdminEditor, useAdminConfirm에 있다.
export { useAdminProducts } from './composables/useAdminProducts'
export { default as AdminProductForm } from './components/AdminProductForm.vue'
export { default as AdminProductSearch } from './components/AdminProductSearch.vue'
export { default as AdminProductTable } from './components/AdminProductTable.vue'

// ── 이벤트 관리 (AdminEventsPage.vue)
//
// useAdminEvents({ enabled: isAdmin }) → 목록(list), 상세(detail, openDetail),
//   등록·수정 폼(editor, openCreate, openEdit), 폼의 상품 선택지와 불러오기 상태(form),
//   삭제 확인 창(remove, askRemove), 방금 끝난 일(notice)
// formatEventTime(epochMs) → "2026년 12월 4일 12:00"
export { useAdminEvents } from './composables/useAdminEvents'
export { formatEventTime } from './model/admin.model'
export { default as AdminEventDetail } from './components/AdminEventDetail.vue'
export { default as AdminEventForm } from './components/AdminEventForm.vue'
export { default as AdminEventTable } from './components/AdminEventTable.vue'

// ── 회원 관리 (AdminMembersPage.vue). 조회만 한다.
//
// useAdminMembers({ enabled: isAdmin }) → 검색(search, submitSearch), 목록(list, emptyMessage)
export { useAdminMembers } from './composables/useAdminMembers'
export { default as AdminMemberSearch } from './components/AdminMemberSearch.vue'
export { default as AdminMemberTable } from './components/AdminMemberTable.vue'

// ── 화면마다 추가할 것 (아직 없음). 화면 PR에서 api/admin.queries.js의 훅을 composable로 감싸 공개한다.
//   상품 관리처럼 관리자 확인을 enabled로 받고, 목록·폼·확인 창은 useAdminList, useAdminEditor, useAdminConfirm과
//   AdminList, AdminEditorForm을 다시 쓴다.
//
//   라우트 이름과 경로            페이지                    쓰는 훅
//   admin-chats     /admin/chats     AdminChatsPage.vue     최근 채팅, 숨김·경고·정지, chat의 useChatSanctions, 제재 해제
//
// 주고받는 값 (시각은 epoch ms)
//   상품   { code, name, price, stock, deleted }
//   이벤트 { eventId, productCode, productName, price, totalStock, remainingStock, openAt, closeAt }
//   회원   { email, name, nickname, phone, role: 'USER' | 'ADMIN', withdrawn, joinedAt, withdrawnAt: number | null }
//   채팅   { chatId, nickname, content, role: 'USER' | 'ADMIN', sentAt }
