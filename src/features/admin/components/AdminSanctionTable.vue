<script setup>
// 제재 중인 회원 표. 원문은 관리자가 열 때만 불러오고, 글자 그대로 그린다 (XSS).
import Badge from '@/shared/ui/Badge.vue'
import Button from '@/shared/ui/Button.vue'
import { SANCTION_REASON_LABEL, SANCTION_TYPE_LABEL } from '../model/admin.model'
import AdminList from './AdminList.vue'

defineProps({
  // { id, nickname, type, reason, opened }[]. 원문을 열었으면 loading, content, errorMessage도 있다. 아직 불러오지 않았으면 null
  items: { type: Array, default: null },
  loading: { type: Boolean, default: false },
  errorMessage: { type: String, default: null },
  hasNext: { type: Boolean, default: false },
  loadingMore: { type: Boolean, default: false },
})
const emit = defineEmits(['select', 'revoke', 'loadMore', 'retry']) // select(원문 여닫기), revoke는 제재를 넘긴다

const columns = [
  { key: 'nickname', label: '닉네임' },
  { key: 'type', label: '제재' },
  { key: 'reason', label: '이유' },
  { key: 'evidence', label: '원문' },
  { key: 'actions', label: '관리', align: 'end' },
]

const nameOf = (sanction) => `${sanction.nickname} ${SANCTION_TYPE_LABEL[sanction.type]}`
const toggleText = (sanction) => (sanction.opened ? '원문 닫기' : '원문 보기')
</script>

<template>
  <AdminList
    caption="제재 중인 회원"
    :columns="columns"
    row-key="id"
    :items="items"
    empty-message="제재 중인 회원이 없어요."
    :loading="loading"
    :error-message="errorMessage"
    :has-next="hasNext"
    :loading-more="loadingMore"
    @load-more="emit('loadMore')"
    @retry="emit('retry')"
  >
    <template #type="{ value }"
      ><Badge>{{ SANCTION_TYPE_LABEL[value] }}</Badge></template
    >
    <template #reason="{ value }">{{ SANCTION_REASON_LABEL[value] }}</template>
    <template #evidence="{ row }">
      <div class="flex min-w-2xs flex-col items-start gap-space-sm">
        <Button
          variant="secondary"
          :aria-label="`${nameOf(row)} ${toggleText(row)}`"
          :aria-expanded="row.opened"
          @click="emit('select', row)"
          >{{ toggleText(row) }}</Button
        >
        <template v-if="row.opened">
          <p v-if="row.loading" role="status" class="text-on-surface-variant">원문을 불러오는 중이에요.</p>
          <p v-else-if="row.errorMessage" role="alert" class="whitespace-normal text-error">{{ row.errorMessage }}</p>
          <p v-else class="wrap-anywhere whitespace-pre-wrap">{{ row.content }}</p>
        </template>
      </div>
    </template>
    <template #actions="{ row }">
      <Button variant="secondary" :aria-label="`${nameOf(row)} 해제`" @click="emit('revoke', row)">해제</Button>
    </template>
  </AdminList>
</template>
