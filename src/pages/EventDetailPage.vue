<script setup>
// 이벤트 상세: 상품, 수량, 마감 뒤 당첨자. 로그인한 회원만 본다. 구매는 홈에서 한다. 조합: event
import { useRoute } from 'vue-router'
import { EventDetail, useEventDetail } from '@/features/event'
import Button from '@/shared/ui/Button.vue'
import ErrorNotice from '@/shared/ui/ErrorNotice.vue'

const route = useRoute()
const { event, phase, now, loading, notFound, errorMessage, retry } = useEventDetail(() => route.params.eventId)
</script>

<template>
  <main
    class="mx-auto flex w-full max-w-page flex-col gap-space-xl px-margin py-space-lg md:px-margin-desktop md:py-space-xl"
  >
    <h1 class="font-headline-lg-mobile text-headline-lg-mobile text-on-surface md:font-headline-lg md:text-headline-lg">
      이벤트 상세
    </h1>

    <p v-if="loading" class="font-body-md text-body-md text-on-surface-variant">이벤트를 불러오는 중이에요.</p>
    <ErrorNotice
      v-else-if="errorMessage"
      :error-message="errorMessage"
      :retry-label="notFound ? null : '다시 시도'"
      @retry="retry"
    >
      <template v-if="notFound" #actions>
        <Button variant="secondary" :to="{ name: 'event-list' }">이벤트 보러 가기</Button>
      </template>
    </ErrorNotice>
    <EventDetail v-else :event="event" :phase="phase" :now="now" />
  </main>
</template>
