<script setup>
// 회원 목록 표. 조회만 한다: 정지, 권한 변경, 강제 탈퇴는 백엔드에 없다 (ADR-020).
import Badge from '@/shared/ui/Badge.vue'
import { formatJoinDate, formatPhone } from '../model/admin.model'
import AdminList from './AdminList.vue'

defineProps({
  // { email, name, nickname, phone, role, withdrawn, joinedAt, withdrawnAt }[]. 아직 불러오지 않았으면 null
  items: { type: Array, default: null },
  emptyMessage: { type: String, required: true },
  loading: { type: Boolean, default: false },
  errorMessage: { type: String, default: null },
  hasNext: { type: Boolean, default: false },
  loadingMore: { type: Boolean, default: false },
})
const emit = defineEmits(['loadMore', 'retry'])

const columns = [
  { key: 'name', label: '이름' },
  { key: 'nickname', label: '닉네임' },
  { key: 'email', label: '이메일' },
  { key: 'phone', label: '휴대폰 번호' },
  { key: 'role', label: '권한' },
  { key: 'joinedAt', label: '가입한 날' },
  { key: 'withdrawnAt', label: '탈퇴한 날' },
]
</script>

<template>
  <AdminList
    caption="회원 목록"
    :columns="columns"
    row-key="email"
    :items="items"
    :empty-message="emptyMessage"
    :loading="loading"
    :error-message="errorMessage"
    :has-next="hasNext"
    :loading-more="loadingMore"
    @load-more="emit('loadMore')"
    @retry="emit('retry')"
  >
    <template #name="{ row }">
      <span class="inline-flex items-center gap-space-sm">
        {{ row.name }}
        <Badge v-if="row.withdrawn">탈퇴</Badge>
      </span>
    </template>
    <template #phone="{ value }">{{ formatPhone(value) }}</template>
    <template #role="{ value }">{{ value === 'ADMIN' ? '관리자' : '회원' }}</template>
    <template #joinedAt="{ value }">{{ formatJoinDate(value) }}</template>
    <template #withdrawnAt="{ value }">{{ value === null ? '' : formatJoinDate(value) }}</template>
  </AdminList>
</template>
