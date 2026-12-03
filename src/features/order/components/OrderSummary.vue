<script setup>
// 주문 내용: 상품명과 결제 금액. 금액은 서버가 준 값을 표기만 한다.
import { formatKrw } from '@/shared/lib/format'

defineProps({
  orderName: { type: String, required: true },
  totalAmount: { type: Number, required: true },
})
</script>

<template>
  <section aria-labelledby="order-summary-title">
    <h2 id="order-summary-title">주문 내용</h2>
    <dl>
      <dt>상품</dt>
      <dd>{{ orderName }}</dd>
      <dt>결제 금액</dt>
      <dd>{{ formatKrw(totalAmount) }}</dd>
    </dl>
  </section>
</template>
