<script setup>
// 관리자 목록 하나: 표와 불러오는 중, 빈 상태, 오류, 더 보기. 네 화면의 표가 함께 쓴다. 값은 useAdminList()에서 받는다.
// 칸의 모양은 shared/ui/Table처럼 열 이름(key)의 슬롯으로 바꾼다.
import Button from '@/shared/ui/Button.vue'
import EmptyState from '@/shared/ui/EmptyState.vue'
import ErrorNotice from '@/shared/ui/ErrorNotice.vue'
import Table from '@/shared/ui/Table.vue'

defineProps({
  caption: { type: String, required: true },
  columns: { type: Array, required: true },
  rowKey: { type: String, required: true },
  items: { type: Array, default: null }, // 아직 불러오지 않았으면 null
  emptyMessage: { type: String, required: true },
  loading: { type: Boolean, default: false },
  errorMessage: { type: String, default: null },
  hasNext: { type: Boolean, default: false },
  loadingMore: { type: Boolean, default: false },
})
const emit = defineEmits(['loadMore', 'retry'])
</script>

<template>
  <div class="flex flex-col gap-space-md">
    <p v-if="loading" role="status" class="font-body-md text-body-md text-on-surface-variant">
      목록을 불러오는 중이에요.
    </p>
    <Table v-else-if="items?.length" :caption="caption" :columns="columns" :rows="items" :row-key="rowKey">
      <template v-for="(_, name) in $slots" :key="name" #[name]="cell">
        <slot :name="name" v-bind="cell" />
      </template>
    </Table>
    <EmptyState v-else-if="items && !errorMessage" :message="emptyMessage" />

    <ErrorNotice v-if="errorMessage" :error-message="errorMessage" retry-label="다시 시도" @retry="emit('retry')" />
    <Button v-else-if="hasNext" variant="secondary" class="self-center" :loading="loadingMore" @click="emit('loadMore')"
      >더 보기</Button
    >
  </div>
</template>
