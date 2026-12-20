<script setup>
// 상품 목록 표
import { formatCount, formatKrw } from '@/shared/lib/format'
import Badge from '@/shared/ui/Badge.vue'
import Button from '@/shared/ui/Button.vue'
import AdminList from './AdminList.vue'

defineProps({
  items: { type: Array, default: null }, // 상품[]. 아직 불러오지 않았으면 null
  emptyMessage: { type: String, required: true },
  loading: { type: Boolean, default: false },
  errorMessage: { type: String, default: null },
  hasNext: { type: Boolean, default: false },
  loadingMore: { type: Boolean, default: false },
  restoringCode: { type: String, default: null }, // 복구하는 중인 상품의 코드
})
const emit = defineEmits(['edit', 'remove', 'restore', 'loadMore', 'retry']) // edit, remove, restore는 상품을 넘긴다

const columns = [
  { key: 'code', label: '코드' },
  { key: 'name', label: '이름' },
  { key: 'price', label: '정가', align: 'end' },
  { key: 'stock', label: '재고', align: 'end' },
  { key: 'actions', label: '관리', align: 'end' },
]
</script>

<template>
  <AdminList
    caption="상품 목록"
    :columns="columns"
    row-key="code"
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
        <Badge v-if="row.deleted">삭제됨</Badge>
      </span>
    </template>
    <template #price="{ value }">{{ formatKrw(value) }}</template>
    <template #stock="{ value }">{{ formatCount(value) }}</template>
    <template #actions="{ row }">
      <span class="inline-flex gap-space-sm">
        <Button
          v-if="row.deleted"
          variant="secondary"
          :aria-label="`${row.name} 복구`"
          :loading="restoringCode === row.code"
          :disabled="restoringCode !== null"
          @click="emit('restore', row)"
          >복구</Button
        >
        <template v-else>
          <Button variant="secondary" :aria-label="`${row.name} 수정`" @click="emit('edit', row)">수정</Button>
          <Button variant="secondary" :aria-label="`${row.name} 삭제`" @click="emit('remove', row)">삭제</Button>
        </template>
      </span>
    </template>
  </AdminList>
</template>
