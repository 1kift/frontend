<script setup>
// 홈: 진행 중이거나 다음에 열릴 이벤트와 구매 버튼, 전체 이벤트 목록. 조합: event, order, auth
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuth } from '@/features/auth'
import { eventErrorMessage, EventFeature, EventList, useEventListQuery, useUpcomingEvent } from '@/features/event'
import { OrderPurchaseButton, toCheckoutQuery, useOrderPurchase } from '@/features/order'
import Button from '@/shared/ui/Button.vue'
import ErrorNotice from '@/shared/ui/ErrorNotice.vue'

const route = useRoute()
const router = useRouter()
const { isLoggedIn } = useAuth()
const { event, phase, now, loading, errorMessage, retry } = useUpcomingEvent()
const { purchase, purchasing, errorMessage: purchaseErrorMessage } = useOrderPurchase()
const list = useEventListQuery()

const listErrorMessage = computed(() => (list.error.value ? eventErrorMessage(list.error.value) : null))

async function buy() {
  // 로그인하면 이 화면으로 돌아온다. 주문은 자동으로 만들지 않고 사용자가 다시 누른다.
  if (!isLoggedIn.value) {
    router.push({ name: 'login', query: { redirect: route.fullPath } })
    return
  }
  const order = await purchase({ eventId: event.value.eventId })
  if (order) {
    router.push({ name: 'checkout', params: { orderNo: order.orderNo }, query: toCheckoutQuery(order.expiresAt) })
  }
}

/** 첫 페이지를 못 불러왔으면 처음부터, 다음 페이지를 못 불러왔으면 그 페이지부터 다시 불러온다. */
function retryList() {
  if (list.isFetchNextPageError.value) list.fetchNextPage()
  else list.refetch()
}
</script>

<template>
  <main
    class="mx-auto flex w-full max-w-page flex-col gap-space-xl px-margin py-space-lg md:px-margin-desktop md:py-space-xl"
  >
    <h1 class="sr-only">이벤트</h1>

    <EventFeature v-if="event" :event="event" :phase="phase" :now="now">
      <template #action>
        <div class="flex flex-col gap-space-md">
          <OrderPurchaseButton
            :phase="phase"
            :open-at="event.openAt"
            :price="event.price"
            :loading="purchasing"
            @submit="buy"
          />
          <ErrorNotice v-if="purchaseErrorMessage" :error-message="purchaseErrorMessage" />
        </div>
      </template>
    </EventFeature>
    <section v-else aria-label="다음 이벤트" :aria-busy="loading" class="rounded-md bg-surface-container p-space-lg md:p-space-xl">
      <ErrorNotice v-if="errorMessage" :error-message="errorMessage" retry-label="다시 시도" @retry="retry" />
      <p v-else class="font-body-md text-body-md text-on-surface-variant">
        {{ loading ? '이벤트를 불러오는 중이에요.' : '예정된 이벤트가 없어요. 다음에 다시 들러 주세요.' }}
      </p>
    </section>

    <section aria-labelledby="event-list-title" class="flex flex-col gap-space-md">
      <h2 id="event-list-title" class="font-headline-md text-headline-md text-on-surface">전체 이벤트</h2>
      <p v-if="list.isLoading.value" class="font-body-md text-body-md text-on-surface-variant">
        목록을 불러오는 중이에요.
      </p>
      <EventList v-if="list.data.value?.length" :events="list.data.value" :now="now" />
      <p v-else-if="list.isSuccess.value" class="font-body-md text-body-md text-on-surface-variant">
        아직 이벤트가 없어요.
      </p>
      <ErrorNotice v-if="listErrorMessage" :error-message="listErrorMessage" retry-label="다시 시도" @retry="retryList" />
      <Button
        v-else-if="list.hasNextPage.value"
        variant="secondary"
        class="self-center"
        :loading="list.isFetchingNextPage.value"
        @click="list.fetchNextPage()"
        >더 보기</Button
      >
    </section>
  </main>
</template>
