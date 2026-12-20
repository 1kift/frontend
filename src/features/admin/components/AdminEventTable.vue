<script setup>
// 이벤트 목록 표. 시작 전 이벤트에만 수정과 삭제가 있다 (시작한 이벤트는 서버도 거절한다: EVENT_ALREADY_STARTED).
import { EVENT_PHASE, getEventPhase } from '@/features/event'
import { formatKrw } from '@/shared/lib/format'
import Badge from '@/shared/ui/Badge.vue'
import Button from '@/shared/ui/Button.vue'
import { formatEventTime } from '../model/admin.model'
import AdminList from './AdminList.vue'

const props = defineProps({
  items: { type: Array, default: null }, // { eventId, price, openAt, closeAt }[]. 아직 불러오지 않았으면 null
  now: { type: Number, required: true }, // 서버 기준 현재 시각
  loading: { type: Boolean, default: false },
  errorMessage: { type: String, default: null },
  hasNext: { type: Boolean, default: false },
  loadingMore: { type: Boolean, default: false },
})
const emit = defineEmits(['select', 'edit', 'remove', 'loadMore', 'retry']) // select, edit, remove는 이벤트를 넘긴다

const columns = [
  { key: 'phase', label: '상태' },
  { key: 'openAt', label: '시작' },
  { key: 'closeAt', label: '종료' },
  { key: 'price', label: '판매 가격', align: 'end' },
  { key: 'actions', label: '관리', align: 'end' },
]
const PHASE_LABEL = {
  [EVENT_PHASE.SCHEDULED]: '예정',
  [EVENT_PHASE.OPEN]: '진행 중',
  [EVENT_PHASE.CLOSED]: '마감',
}

const phaseOf = (event) => getEventPhase(event, props.now)
const isScheduled = (event) => phaseOf(event) === EVENT_PHASE.SCHEDULED
const nameOf = (event) => `${formatEventTime(event.openAt)} 이벤트`
</script>

<template>
  <AdminList
    caption="이벤트 목록"
    :columns="columns"
    row-key="eventId"
    :items="items"
    empty-message="아직 이벤트가 없어요."
    :loading="loading"
    :error-message="errorMessage"
    :has-next="hasNext"
    :loading-more="loadingMore"
    @load-more="emit('loadMore')"
    @retry="emit('retry')"
  >
    <template #phase="{ row }"
      ><Badge>{{ PHASE_LABEL[phaseOf(row)] }}</Badge></template
    >
    <template #openAt="{ value }">{{ formatEventTime(value) }}</template>
    <template #closeAt="{ value }">{{ formatEventTime(value) }}</template>
    <template #price="{ value }">{{ formatKrw(value) }}</template>
    <template #actions="{ row }">
      <span class="inline-flex gap-space-sm">
        <Button variant="secondary" :aria-label="`${nameOf(row)} 상세`" @click="emit('select', row)">상세</Button>
        <template v-if="isScheduled(row)">
          <Button variant="secondary" :aria-label="`${nameOf(row)} 수정`" @click="emit('edit', row)">수정</Button>
          <Button variant="secondary" :aria-label="`${nameOf(row)} 삭제`" @click="emit('remove', row)">삭제</Button>
        </template>
      </span>
    </template>
  </AdminList>
</template>
