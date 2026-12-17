<script setup>
// 내 상품: 내 주문 내역을 보여 준다. 기프티콘은 관리자가 문자로 보내서 이 화면에 없다. 조합: order
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { OrderList, orderListErrorMessage, useOrderListQuery } from '@/features/order'
import Button from '@/shared/ui/Button.vue'
import EmptyState from '@/shared/ui/EmptyState.vue'
import ErrorNotice from '@/shared/ui/ErrorNotice.vue'

const router = useRouter()
const list = useOrderListQuery()

const errorMessage = computed(() => (list.error.value ? orderListErrorMessage(list.error.value) : null))

/** 다음 페이지를 못 불러왔으면 그 페이지부터, 아니면 처음부터 다시 불러온다. */
function retry() {
  if (list.isFetchNextPageError.value) list.fetchNextPage()
  else list.refetch()
}

/** 목록 응답으로는 남은 결제 시간을 알 수 없어서 expiresAt 없이 간다. 기한이 지났으면 체크아웃의 결제 준비가 알린다. */
function pay(orderNo) {
  router.push({ name: 'checkout', params: { orderNo } })
}
</script>

<template>
  <main
    class="mx-auto flex w-full max-w-page flex-col gap-space-xl px-margin py-space-lg md:px-margin-desktop md:py-space-xl"
  >
    <div class="flex flex-col gap-space-sm">
      <h1
        class="font-headline-lg-mobile text-headline-lg-mobile text-on-surface md:font-headline-lg md:text-headline-lg"
      >
        내 상품
      </h1>
      <p class="font-body-md text-body-md text-on-surface-variant">기프티콘은 가입한 휴대폰 번호로 보내 드려요.</p>
    </div>

    <section aria-labelledby="order-list-title" class="flex flex-col gap-space-md">
      <h2 id="order-list-title" class="font-headline-md text-headline-md text-on-surface">주문 내역</h2>
      <p v-if="list.isLoading.value" class="font-body-md text-body-md text-on-surface-variant">
        주문 내역을 불러오는 중이에요.
      </p>
      <OrderList v-if="list.data.value?.length" :orders="list.data.value" @select="pay" />
      <EmptyState v-else-if="list.isSuccess.value" message="아직 주문한 상품이 없어요.">
        <template #actions>
          <Button variant="secondary" :to="{ name: 'event-list' }">이벤트 보러 가기</Button>
        </template>
      </EmptyState>
      <ErrorNotice v-if="errorMessage" :error-message="errorMessage" retry-label="다시 시도" @retry="retry" />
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
