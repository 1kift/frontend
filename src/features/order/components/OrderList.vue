<script setup>
// 내 주문 목록. 받은 순서(최신순) 그대로 그린다. 결제하기는 서버가 payable이라고 한 주문에만 보여 준다.
import { computed } from 'vue'
import { formatClock, formatCount, formatDate, formatKrw } from '@/shared/lib/format'
import Button from '@/shared/ui/Button.vue'
import { ORDER_STATUS, orderStatusLabel } from '../model/order.model'

const props = defineProps({
  // { orderNo, productName, quantity, totalAmount, status, payable, orderedAt }[]
  orders: { type: Array, required: true },
})
const emit = defineEmits(['select']) // 결제하기를 누른 주문의 orderNo

const rows = computed(() =>
  props.orders.map((order) => ({
    orderNo: order.orderNo,
    statusLabel: orderStatusLabel(order.status),
    awaiting: order.status === ORDER_STATUS.AWAITING_PAYMENT,
    productName: order.productName ?? '상품 이름을 확인할 수 없어요',
    detail: `${formatDate(order.orderedAt)} ${formatClock(order.orderedAt)} · ${formatCount(order.quantity)}`,
    amount: formatKrw(order.totalAmount),
    payable: order.payable,
  })),
)
</script>

<template>
  <ul class="flex flex-col gap-space-sm">
    <li
      v-for="row in rows"
      :key="row.orderNo"
      class="flex flex-col gap-space-md rounded-md bg-surface-container-low p-space-md"
    >
      <div class="flex items-center justify-between gap-space-md">
        <div class="flex min-w-0 flex-col gap-space-xs">
          <span
            class="font-label-badge text-label-badge"
            :class="row.awaiting ? 'text-secondary-container' : 'text-on-surface-variant'"
            >{{ row.statusLabel }}</span
          >
          <span class="font-body-lg text-body-lg break-words text-on-surface">{{ row.productName }}</span>
          <span class="font-body-sm text-body-sm text-on-surface-variant">{{ row.detail }}</span>
        </div>
        <span class="shrink-0 font-label-numeric text-label-numeric text-on-surface">{{ row.amount }}</span>
      </div>
      <Button v-if="row.payable" variant="secondary" class="w-full" @click="emit('select', row.orderNo)"
        >결제하기</Button
      >
    </li>
  </ul>
</template>
