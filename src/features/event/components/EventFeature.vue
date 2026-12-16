<script setup>
// 홈 위쪽의 이벤트 한 건 (DESIGN.md card): 기간, 가격, 카운트다운. 구매 버튼은 order의 것이라 페이지가 action 슬롯에 넣는다.
import { computed } from 'vue'
import { formatKrw } from '@/shared/lib/format'
import { EVENT_PHASE, formatEventPeriod } from '../model/event.model'
import EventCountdown from './EventCountdown.vue'

const props = defineProps({
  event: { type: Object, required: true }, // { eventId, price, openAt, closeAt }
  phase: { type: String, required: true, validator: (value) => Object.values(EVENT_PHASE).includes(value) },
  now: { type: Number, required: true }, // 서버 기준 현재 시각
})

const TITLES = {
  [EVENT_PHASE.SCHEDULED]: '곧 이벤트가 열려요',
  [EVENT_PHASE.OPEN]: '지금 살 수 있어요',
  [EVENT_PHASE.SOLD_OUT]: '모두 팔렸어요',
  [EVENT_PHASE.CLOSED]: '이벤트가 끝났어요',
}

const countdown = computed(() => {
  if (props.phase === EVENT_PHASE.SCHEDULED) return { label: '오픈까지 남은 시간', until: props.event.openAt }
  if (props.phase === EVENT_PHASE.OPEN) return { label: '마감까지 남은 시간', until: props.event.closeAt }
  return null
})
</script>

<template>
  <section
    aria-labelledby="event-feature-title"
    class="grid gap-space-lg rounded-md bg-surface-container p-space-lg md:p-space-xl lg:grid-cols-2 lg:items-center"
  >
    <div class="flex flex-col gap-space-sm">
      <h2
        id="event-feature-title"
        class="font-headline-lg-mobile text-headline-lg-mobile text-on-surface md:font-headline-lg md:text-headline-lg"
      >
        {{ TITLES[phase] }}
      </h2>
      <p class="font-body-lg text-body-lg text-on-surface-variant">{{ formatEventPeriod(event) }}</p>
      <p class="font-label-numeric text-label-numeric text-secondary-container">{{ formatKrw(event.price) }}</p>
    </div>

    <div class="flex flex-col gap-space-lg">
      <EventCountdown v-if="countdown" :label="countdown.label" :until="countdown.until" :now="now" />
      <slot name="action" />
    </div>
  </section>
</template>
