<script setup>
// 이벤트 상세 (관리자): 목록에 없는 상품 이름과 수량. 수량은 서버가 준 값을 표기만 한다.
import { computed } from 'vue'
import { formatCount, formatKrw } from '@/shared/lib/format'
import Card from '@/shared/ui/Card.vue'
import { formatEventTime } from '../model/admin.model'
import AdminPanel from './AdminPanel.vue'

const props = defineProps({
  // { productCode, productName, price, totalStock, remainingStock, openAt, closeAt }. 아직 불러오지 않았으면 null
  event: { type: Object, default: null },
  errorMessage: { type: String, default: null },
})
const emit = defineEmits(['close', 'retry'])

const rows = computed(() => {
  if (!props.event) return []
  const { productCode, productName, price, totalStock, remainingStock, openAt, closeAt } = props.event
  return [
    { label: '상품', value: `${productName} (${productCode})` },
    { label: '판매 가격', value: formatKrw(price), price: true },
    { label: '전체 수량', value: formatCount(totalStock) },
    { label: '남은 수량', value: formatCount(remainingStock) },
    { label: '시작', value: formatEventTime(openAt) },
    { label: '종료', value: formatEventTime(closeAt) },
  ]
})
</script>

<template>
  <AdminPanel
    title="이벤트 상세"
    :ready="Boolean(event)"
    :error-message="errorMessage"
    @close="emit('close')"
    @retry="emit('retry')"
  >
    <Card as="dl" variant="inset" class="flex flex-col gap-space-sm">
      <div v-for="row in rows" :key="row.label" class="flex items-center justify-between gap-space-md">
        <dt class="shrink-0 font-label-badge text-label-badge text-on-surface-variant">{{ row.label }}</dt>
        <dd
          class="min-w-0 text-right break-words"
          :class="
            row.price
              ? 'font-label-numeric text-label-numeric text-secondary-container'
              : 'font-body-lg text-body-lg text-on-surface'
          "
        >
          {{ row.value }}
        </dd>
      </div>
    </Card>
  </AdminPanel>
</template>
