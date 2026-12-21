<script setup>
// 이벤트 상세 (DESIGN.md card): 상품, 가격, 기간과 단계마다 다른 내용. 수량은 서버가 준 값을 표기만 한다.
// 오픈 전: 전체 수량 / 진행 중(결제 대기, 품절 포함): 전체·남은 수량 / 마감: 당첨자
import { computed } from 'vue'
import { formatCount, formatKrw } from '@/shared/lib/format'
import Card from '@/shared/ui/Card.vue'
import EmptyState from '@/shared/ui/EmptyState.vue'
import { EVENT_PHASE, eventPhaseLabel, formatEventPeriod, RESTOCK_NOTICE } from '../model/event.model'
import EventCountdown from './EventCountdown.vue'

const props = defineProps({
  // { productName, price, totalStock, remainingStock, winners: { nickname, mine }[], openAt, closeAt }
  event: { type: Object, required: true },
  phase: { type: String, required: true, validator: (value) => Object.values(EVENT_PHASE).includes(value) },
  now: { type: Number, required: true }, // 서버 기준 현재 시각
})

const open = computed(() => props.phase === EVENT_PHASE.OPEN)
const closed = computed(() => props.phase === EVENT_PHASE.CLOSED)
const scheduled = computed(() => props.phase === EVENT_PHASE.SCHEDULED)

const stocks = computed(() => {
  const total = { label: '전체 수량', value: formatCount(props.event.totalStock) }
  return scheduled.value ? [total] : [total, { label: '남은 수량', value: formatCount(props.event.remainingStock) }]
})
const countdown = computed(() => {
  if (scheduled.value) return { label: '오픈까지 남은 시간', until: props.event.openAt }
  if (props.phase === EVENT_PHASE.SOLD_OUT) return null
  return { label: '마감까지 남은 시간', until: props.event.closeAt }
})
</script>

<template>
  <div class="flex flex-col gap-space-xl">
    <Card as="section" aria-labelledby="event-detail-title" class="flex flex-col gap-space-lg">
      <div class="flex flex-col gap-space-sm">
        <p
          class="font-label-badge text-label-badge"
          :class="open ? 'text-secondary-container' : 'text-on-surface-variant'"
        >
          {{ eventPhaseLabel(phase) }}
        </p>
        <h2 id="event-detail-title" class="font-headline-md text-headline-md break-words text-on-surface">
          {{ event.productName }}
        </h2>
        <p class="font-body-lg text-body-lg text-on-surface-variant">{{ formatEventPeriod(event) }}</p>
        <p class="font-label-numeric text-label-numeric text-secondary-container">{{ formatKrw(event.price) }}</p>
      </div>

      <template v-if="!closed">
        <Card as="dl" variant="inset" class="flex flex-col gap-space-sm">
          <div v-for="stock in stocks" :key="stock.label" class="flex items-center justify-between gap-space-md">
            <dt class="font-label-badge text-label-badge text-on-surface-variant">{{ stock.label }}</dt>
            <dd class="font-body-lg text-body-lg text-on-surface tabular-nums">{{ stock.value }}</dd>
          </div>
        </Card>
        <p v-if="phase === EVENT_PHASE.ALL_RESERVED" class="font-body-md text-body-md text-on-surface-variant">
          {{ RESTOCK_NOTICE }}
        </p>
        <EventCountdown v-if="countdown" :label="countdown.label" :until="countdown.until" :now="now" />
      </template>
    </Card>

    <section v-if="closed" aria-labelledby="event-winners-title" class="flex flex-col gap-space-md">
      <h2 id="event-winners-title" class="font-headline-md text-headline-md text-on-surface">당첨자</h2>
      <ol v-if="event.winners.length" class="flex flex-col gap-space-sm">
        <Card
          v-for="(winner, index) in event.winners"
          :key="index"
          as="li"
          variant="inset"
          class="flex items-center justify-between gap-space-md"
        >
          <span class="min-w-0 font-body-md text-body-md break-words text-on-surface">{{ winner.nickname }}</span>
          <span v-if="winner.mine" class="shrink-0 font-label-badge text-label-badge text-secondary-container"
            >내 당첨</span
          >
        </Card>
      </ol>
      <EmptyState v-else message="아직 당첨자가 없어요." />
    </section>
  </div>
</template>
