<script setup>
// 이벤트 관리 (관리자): 목록, 상세, 등록, 시작 전 이벤트의 수정과 삭제. 조합: admin
import { computed } from 'vue'
import {
  AdminEventDetail,
  AdminEventForm,
  AdminEventTable,
  AdminGuard,
  formatEventTime,
  useAdminAccess,
  useAdminEvents,
} from '@/features/admin'
import { useServerNow } from '@/shared/lib/server-time'
import Button from '@/shared/ui/Button.vue'
import Dialog from '@/shared/ui/Dialog.vue'

const { isAdmin, loading, errorMessage, retry } = useAdminAccess()
const { list, detail, openDetail, editor, form, openCreate, openEdit, remove, askRemove, notice } = useAdminEvents({
  enabled: isAdmin,
})
const now = useServerNow()

const removingTime = computed(() => (remove.target ? formatEventTime(remove.target.openAt) : ''))
</script>

<template>
  <main
    class="mx-auto flex w-full max-w-page flex-col gap-space-md px-margin py-space-lg md:px-margin-desktop md:py-space-xl"
  >
    <h1 class="font-headline-lg-mobile text-headline-lg-mobile text-on-surface md:font-headline-lg md:text-headline-lg">
      이벤트 관리
    </h1>

    <AdminGuard :is-admin="isAdmin" :loading="loading" :error-message="errorMessage" @retry="retry">
      <div class="flex items-center justify-between gap-space-md">
        <!-- 화면 낭독기가 바뀐 글을 읽도록 비어 있을 때도 둔다. -->
        <p role="status" class="font-body-md text-body-md text-on-surface">{{ notice }}</p>
        <Button variant="secondary" class="shrink-0" @click="openCreate">이벤트 등록</Button>
      </div>

      <AdminEventForm
        v-if="editor.mode"
        :key="editor.id ?? 'create'"
        v-model="editor.values"
        :mode="editor.mode"
        :product-options="form.productOptions"
        :field-errors="editor.fieldErrors"
        :ready="form.ready"
        :load-error-message="form.loadErrorMessage"
        :loading="editor.submitting"
        :error-message="editor.errorMessage"
        @submit="editor.submit"
        @close="editor.close"
        @retry="form.retryLoad"
      />
      <AdminEventDetail
        v-else-if="detail.id"
        :key="`detail-${detail.id}`"
        :event="detail.event"
        :error-message="detail.errorMessage"
        @close="detail.close"
        @retry="detail.retry"
      />

      <AdminEventTable
        :items="list.items"
        :now="now"
        :loading="list.loading"
        :error-message="list.errorMessage"
        :has-next="list.hasNext"
        :loading-more="list.loadingMore"
        @select="openDetail"
        @edit="openEdit"
        @remove="askRemove"
        @load-more="list.loadMore"
        @retry="list.retry"
      />

      <Dialog
        :open="remove.open"
        title="이벤트를 삭제할까요?"
        confirm-text="삭제하기"
        :loading="remove.loading"
        :error-message="remove.errorMessage"
        @submit="remove.submit"
        @close="remove.close"
        >{{ removingTime }} 이벤트는 되돌릴 수 없고, 옮겨 온 재고는 상품으로 돌아가요.</Dialog
      >
    </AdminGuard>
  </main>
</template>
