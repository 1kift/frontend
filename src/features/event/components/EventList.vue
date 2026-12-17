<script setup>
// 전체 이벤트 목록. 받은 순서(시작 시각이 빠른 순) 그대로 그린다. 한 줄을 누르면 상세로 간다.
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { formatKrw } from '@/shared/lib/format'
import Card from '@/shared/ui/Card.vue'
import { EVENT_PHASE, eventPhaseLabel, formatEventPeriod, getEventPhase } from '../model/event.model'

const props = defineProps({
  events: { type: Array, required: true }, // { eventId, price, openAt, closeAt }[]
  now: { type: Number, required: true }, // 서버 기준 현재 시각
})

const rows = computed(() =>
  props.events.map((event) => {
    const phase = getEventPhase(event, props.now)
    return {
      eventId: event.eventId,
      period: formatEventPeriod(event),
      price: formatKrw(event.price),
      phaseLabel: eventPhaseLabel(phase),
      open: phase === EVENT_PHASE.OPEN,
      closed: phase === EVENT_PHASE.CLOSED,
    }
  }),
)
</script>

<template>
  <ul class="flex flex-col gap-space-sm">
    <Card
      v-for="row in rows"
      :key="row.eventId"
      as="li"
      variant="inset"
      class="relative flex items-center justify-between gap-space-md"
    >
      <div class="flex flex-col gap-space-xs">
        <span
          class="font-label-badge text-label-badge"
          :class="row.open ? 'text-secondary-container' : 'text-on-surface-variant'"
          >{{ row.phaseLabel }}</span
        >
        <!-- after:inset-0: 글자만이 아니라 한 줄 전체를 누를 수 있다 -->
        <RouterLink
          :to="{ name: 'event-detail', params: { eventId: row.eventId } }"
          class="font-body-md text-body-md after:absolute after:inset-0 after:rounded-md"
          :class="row.closed ? 'text-on-surface-variant' : 'text-on-surface'"
          >{{ row.period }}</RouterLink
        >
      </div>
      <span
        class="shrink-0 font-label-numeric text-label-numeric"
        :class="row.closed ? 'text-on-surface-variant' : 'text-secondary-container'"
        >{{ row.price }}</span
      >
    </Card>
  </ul>
</template>
