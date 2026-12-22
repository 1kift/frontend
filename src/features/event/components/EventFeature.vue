<script setup>
// 홈 위쪽의 이벤트 한 건 (DESIGN.md card): 기간, 가격, 카운트다운. 구매 버튼은 order의 것이라 페이지가 action 슬롯에 넣는다.
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { formatKrw } from '@/shared/lib/format'
import Card from '@/shared/ui/Card.vue'
import {
  canShowPurchase,
  EVENT_PHASE,
  formatEventPeriod,
  PURCHASE_MIN_HEIGHT,
  PURCHASE_MIN_WIDTH,
  RESTOCK_NOTICE,
} from '../model/event.model'
import EventCountdown from './EventCountdown.vue'
import EventPurchasePosition from './EventPurchasePosition.vue'

const props = defineProps({
  event: { type: Object, required: true }, // { eventId, price, openAt, closeAt }
  phase: { type: String, required: true, validator: (value) => Object.values(EVENT_PHASE).includes(value) },
  now: { type: Number, required: true }, // 서버 기준 현재 시각
  productName: { type: String, default: null }, // 로그인한 회원만 안다. 오픈부터 마감까지 제목이 된다
})

const TITLES = {
  [EVENT_PHASE.SCHEDULED]: '곧 이벤트가 열려요',
  [EVENT_PHASE.OPEN]: '지금 살 수 있어요',
  [EVENT_PHASE.ALL_RESERVED]: '모두 결제 중이에요',
  [EVENT_PHASE.SOLD_OUT]: '모두 팔렸어요',
  [EVENT_PHASE.CLOSED]: '이벤트가 끝났어요',
}

const purchaseVisible = ref(canShowPurchase(window.innerWidth, window.innerHeight))
function updateViewport() {
  purchaseVisible.value = canShowPurchase(window.innerWidth, window.innerHeight)
}
onMounted(() => window.addEventListener('resize', updateViewport))
onUnmounted(() => window.removeEventListener('resize', updateViewport))

const title = computed(() => {
  if (props.phase === EVENT_PHASE.OPEN && !purchaseVisible.value && !props.productName) return '이벤트가 진행 중이에요'
  const started = ![EVENT_PHASE.SCHEDULED, EVENT_PHASE.CLOSED].includes(props.phase)
  return (started && props.productName) || TITLES[props.phase]
})

const countdown = computed(() => {
  if (props.phase === EVENT_PHASE.SCHEDULED) return { label: '오픈까지 남은 시간', until: props.event.openAt }
  if ([EVENT_PHASE.OPEN, EVENT_PHASE.ALL_RESERVED].includes(props.phase)) {
    return { label: '마감까지 남은 시간', until: props.event.closeAt }
  }
  return null
})
</script>

<template>
  <!-- 1024px부터 1280px까지는 옆에 채팅이 있어 좁다. 두 칸으로 나누면 구매 버튼의 글자가 두 줄이 된다. -->
  <Card as="section" aria-labelledby="event-feature-title" class="grid gap-space-lg xl:grid-cols-2 xl:items-center">
    <div class="flex min-w-0 flex-col gap-space-sm">
      <h2
        id="event-feature-title"
        class="font-headline-lg-mobile text-headline-lg-mobile break-words text-on-surface md:font-headline-lg md:text-headline-lg"
      >
        {{ title }}
      </h2>
      <p class="font-body-lg text-body-lg text-on-surface-variant">{{ formatEventPeriod(event) }}</p>
      <p class="font-label-numeric text-label-numeric text-secondary-container">{{ formatKrw(event.price) }}</p>
    </div>

    <div class="flex flex-col gap-space-lg">
      <EventCountdown v-if="countdown" :label="countdown.label" :until="countdown.until" :now="now" />
      <EventPurchasePosition :key="event.eventId" :open="phase === EVENT_PHASE.OPEN" :visible="purchaseVisible">
        <template #unavailable>
          <p role="status" class="font-body-md text-body-md text-on-surface-variant">
            <template v-if="phase === EVENT_PHASE.SCHEDULED || phase === EVENT_PHASE.OPEN">
              구매하려면 브라우저 창을 가로 {{ PURCHASE_MIN_WIDTH.toLocaleString('ko-KR') }}px, 세로
              {{ PURCHASE_MIN_HEIGHT }}px 이상으로 넓혀 주세요.
            </template>
            <template v-else>{{ TITLES[phase] }}</template>
          </p>
        </template>
        <template #default>
          <slot name="action" />
        </template>
      </EventPurchasePosition>
      <p v-if="phase === EVENT_PHASE.ALL_RESERVED" class="font-body-md text-body-md text-on-surface-variant">
        {{ RESTOCK_NOTICE }}
      </p>
    </div>
  </Card>
</template>
