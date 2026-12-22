<script setup>
// 홈: 진행 중이거나 다음에 열릴 이벤트와 구매 버튼, 전체 이벤트 목록, 필독 안내, 전체 채팅. 조합: event, order, chat, auth
import { computed, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuth } from '@/features/auth'
import { ChatLayout, ChatPanel, useChatRoom, useChatSanctions } from '@/features/chat'
import {
  EVENT_PHASE,
  eventErrorMessage,
  EventFeature,
  EventList,
  EventNotice,
  useEventListQuery,
  useUpcomingEvent,
} from '@/features/event'
import { OrderPurchaseButton, toCheckoutQuery, useOrderPurchase } from '@/features/order'
import Button from '@/shared/ui/Button.vue'
import Card from '@/shared/ui/Card.vue'
import EmptyState from '@/shared/ui/EmptyState.vue'
import ErrorNotice from '@/shared/ui/ErrorNotice.vue'

const route = useRoute()
const router = useRouter()
const { isLoggedIn } = useAuth()
const { event, phase, productName, now, loading, errorMessage, retry, refreshStock } = useUpcomingEvent({
  loggedIn: isLoggedIn,
})
const { purchase, purchasing, errorMessage: purchaseErrorMessage, outOfStock, clearError } = useOrderPurchase()
const list = useEventListQuery()
const chatVisible = ref(false)
const chat = reactive(useChatRoom({ enabled: chatVisible }))
const sanctions = reactive(useChatSanctions()) // 관리자에게만 보이는 제재 목록

const listErrorMessage = computed(() => (list.error.value ? eventErrorMessage(list.error.value) : null))

// 채팅을 닫으면 열어 둔 제재 원문도 지운다.
watch(chatVisible, (visible) => {
  if (!visible) sanctions.select(null)
})

// 버튼이 수량 상태를 보여 주면 "남은 수량이 없어요" 오류는 지운다. 수량이 돌아왔을 때 옛 문구가 남지 않는다.
watch([phase, outOfStock], () => {
  if (outOfStock.value && phase.value !== EVENT_PHASE.OPEN) clearError()
})

/** 로그인하면 이 화면으로 돌아온다. */
function goToLogin() {
  router.push({ name: 'login', query: { redirect: route.fullPath } })
}

async function buy() {
  // 로그인하고 돌아와도 주문은 자동으로 만들지 않는다. 사용자가 다시 누른다.
  if (!isLoggedIn.value) {
    goToLogin()
    return
  }
  const order = await purchase({ eventId: event.value.eventId })
  if (order) {
    router.push({ name: 'checkout', params: { orderNo: order.orderNo }, query: toCheckoutQuery(order.expiresAt) })
  } else if (outOfStock.value) {
    refreshStock()
  }
}

/** 첫 페이지를 못 불러왔으면 처음부터, 다음 페이지를 못 불러왔으면 그 페이지부터 다시 불러온다. */
function retryList() {
  if (list.isFetchNextPageError.value) list.fetchNextPage()
  else list.refetch()
}
</script>

<template>
  <main class="mx-auto w-full max-w-page px-margin py-space-lg md:px-margin-desktop md:py-space-xl">
    <h1 class="sr-only">이벤트</h1>

    <ChatLayout @toggle="chatVisible = $event">
      <div class="flex flex-col gap-space-xl">
        <EventFeature v-if="event" :event="event" :phase="phase" :now="now" :product-name="productName">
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
        <Card v-else as="section" aria-label="다음 이벤트" :aria-busy="loading">
          <ErrorNotice v-if="errorMessage" :error-message="errorMessage" retry-label="다시 시도" @retry="retry" />
          <p v-else-if="loading" class="font-body-md text-body-md text-on-surface-variant">
            이벤트를 불러오는 중이에요.
          </p>
          <EmptyState v-else message="예정된 이벤트가 없어요." />
        </Card>

        <section aria-labelledby="event-list-title" class="flex flex-col gap-space-md">
          <h2 id="event-list-title" class="font-headline-md text-headline-md text-on-surface">전체 이벤트</h2>
          <p v-if="list.isLoading.value" class="font-body-md text-body-md text-on-surface-variant">
            목록을 불러오는 중이에요.
          </p>
          <EventList v-if="list.data.value?.length" :events="list.data.value" :now="now" />
          <EmptyState v-else-if="list.isSuccess.value" message="아직 이벤트가 없어요." />
          <ErrorNotice
            v-if="listErrorMessage"
            :error-message="listErrorMessage"
            retry-label="다시 시도"
            @retry="retryList"
          />
          <Button
            v-else-if="list.hasNextPage.value"
            variant="secondary"
            class="self-center"
            :loading="list.isFetchingNextPage.value"
            @click="list.fetchNextPage()"
            >더 보기</Button
          >
        </section>

        <EventNotice />
      </div>

      <template #chat="{ dismissible, close }">
        <ChatPanel
          v-model="chat.draft"
          :messages="chat.messages"
          :connecting="chat.connecting"
          :login-message="chat.loginMessage"
          :chat-error-message="chat.errorMessage"
          :dismissible="dismissible"
          :is-admin="sanctions.isAdmin"
          :sanctioned-users="sanctions.sanctionedUsers"
          :has-next="sanctions.hasNext"
          :loading="sanctions.loading"
          :error-message="sanctions.errorMessage"
          @submit="chat.send"
          @login="goToLogin"
          @close="close"
          @select="sanctions.select"
          @load-more="sanctions.loadMore"
          @retry="sanctions.retry"
        />
      </template>
    </ChatLayout>
  </main>
</template>
