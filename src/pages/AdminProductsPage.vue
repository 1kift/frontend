<script setup>
// 상품 관리 (관리자): 검색, 등록, 수정, 삭제, 복구. 조합: admin
import {
  AdminGuard,
  AdminProductForm,
  AdminProductSearch,
  AdminProductTable,
  useAdminAccess,
  useAdminProducts,
} from '@/features/admin'
import Button from '@/shared/ui/Button.vue'
import Dialog from '@/shared/ui/Dialog.vue'
import ErrorNotice from '@/shared/ui/ErrorNotice.vue'

const { isAdmin, loading, errorMessage, retry } = useAdminAccess()
const {
  search,
  submitSearch,
  list,
  emptyMessage,
  editor,
  openCreate,
  openEdit,
  remove,
  askRemove,
  restore,
  restoringCode,
  restoreErrorMessage,
  notice,
} = useAdminProducts({ enabled: isAdmin })
</script>

<template>
  <main
    class="mx-auto flex w-full max-w-page flex-col gap-space-md px-margin py-space-lg md:px-margin-desktop md:py-space-xl"
  >
    <h1 class="font-headline-lg-mobile text-headline-lg-mobile text-on-surface md:font-headline-lg md:text-headline-lg">
      상품 관리
    </h1>

    <AdminGuard :is-admin="isAdmin" :loading="loading" :error-message="errorMessage" @retry="retry">
      <div class="flex items-center justify-between gap-space-md">
        <!-- 화면 낭독기가 바뀐 글을 읽도록 비어 있을 때도 둔다. -->
        <p role="status" class="font-body-md text-body-md text-on-surface">{{ notice }}</p>
        <Button variant="secondary" class="shrink-0" @click="openCreate">상품 등록</Button>
      </div>

      <AdminProductForm
        v-if="editor.mode"
        :key="editor.id ?? 'create'"
        v-model="editor.values"
        :mode="editor.mode"
        :field-errors="editor.fieldErrors"
        :ready="editor.ready"
        :load-error-message="editor.loadErrorMessage"
        :loading="editor.submitting"
        :error-message="editor.errorMessage"
        @submit="editor.submit"
        @close="editor.close"
        @retry="editor.retryLoad"
      />

      <AdminProductSearch v-model="search" @submit="submitSearch" />

      <ErrorNotice v-if="restoreErrorMessage" :error-message="restoreErrorMessage" />
      <AdminProductTable
        :items="list.items"
        :empty-message="emptyMessage"
        :loading="list.loading"
        :error-message="list.errorMessage"
        :has-next="list.hasNext"
        :loading-more="list.loadingMore"
        :restoring-code="restoringCode"
        @edit="openEdit"
        @remove="askRemove"
        @restore="restore"
        @load-more="list.loadMore"
        @retry="list.retry"
      />

      <Dialog
        :open="remove.open"
        title="상품을 삭제할까요?"
        confirm-text="삭제하기"
        :loading="remove.loading"
        :error-message="remove.errorMessage"
        @submit="remove.submit"
        @close="remove.close"
        >복구하기 전까지 {{ remove.target?.name }} 상품으로 새 이벤트를 만들 수 없어요.</Dialog
      >
    </AdminGuard>
  </main>
</template>
