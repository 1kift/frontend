<script setup>
// 채팅 관리 (관리자): 최근 채팅의 숨김·경고·정지, 제재 목록과 원문, 제재 해제. 조합: admin
import {
  AdminChatTable,
  AdminGuard,
  AdminSanctionDialog,
  AdminSanctionTable,
  SANCTION_TYPE,
  useAdminAccess,
  useAdminChats,
} from '@/features/admin'
import Button from '@/shared/ui/Button.vue'
import Dialog from '@/shared/ui/Dialog.vue'

const { isAdmin, loading, errorMessage, retry } = useAdminAccess()
const {
  chats,
  sanctions,
  refresh,
  refreshing,
  hide,
  askHide,
  sanction,
  askSanction,
  submitSanction,
  reason,
  reasonErrorMessage,
  revoke,
  askRevoke,
  notice,
} = useAdminChats({ enabled: isAdmin })
</script>

<template>
  <main
    class="mx-auto flex w-full max-w-page flex-col gap-space-md px-margin py-space-lg md:px-margin-desktop md:py-space-xl"
  >
    <h1 class="font-headline-lg-mobile text-headline-lg-mobile text-on-surface md:font-headline-lg md:text-headline-lg">
      채팅 관리
    </h1>

    <AdminGuard :is-admin="isAdmin" :loading="loading" :error-message="errorMessage" @retry="retry">
      <div class="flex items-center justify-between gap-space-md">
        <!-- 화면 낭독기가 바뀐 글을 읽도록 비어 있을 때도 둔다. -->
        <p role="status" class="font-body-md text-body-md text-on-surface">{{ notice }}</p>
        <Button variant="secondary" class="shrink-0" :loading="refreshing" @click="refresh">새로고침</Button>
      </div>

      <section aria-labelledby="admin-chats-title" class="flex flex-col gap-space-md">
        <h2 id="admin-chats-title" class="font-headline-md text-headline-md text-on-surface">최근 채팅</h2>
        <AdminChatTable
          :items="chats.items"
          :loading="chats.loading"
          :error-message="chats.errorMessage"
          @hide="askHide"
          @warn="askSanction($event, SANCTION_TYPE.WARNING)"
          @ban="askSanction($event, SANCTION_TYPE.BAN)"
          @retry="chats.retry"
        />
      </section>

      <section aria-labelledby="admin-sanctions-title" class="flex flex-col gap-space-md">
        <h2 id="admin-sanctions-title" class="font-headline-md text-headline-md text-on-surface">제재 중인 회원</h2>
        <AdminSanctionTable
          :items="sanctions.items"
          :loading="sanctions.loading"
          :error-message="sanctions.errorMessage"
          :has-next="sanctions.hasNext"
          :loading-more="sanctions.loadingMore"
          @select="sanctions.toggleEvidence"
          @revoke="askRevoke"
          @load-more="sanctions.loadMore"
          @retry="sanctions.retry"
        />
      </section>

      <Dialog
        :open="hide.open"
        title="채팅을 숨길까요?"
        confirm-text="숨기기"
        :loading="hide.loading"
        :error-message="hide.errorMessage"
        @submit="hide.submit"
        @close="hide.close"
      >
        <p>모든 사람의 화면에서 사라지고, 되돌릴 수 없어요.</p>
        <p class="mt-space-sm wrap-anywhere text-on-surface-variant">
          {{ hide.target?.nickname }}: {{ hide.target?.content }}
        </p>
      </Dialog>
      <AdminSanctionDialog
        v-model="reason"
        :open="sanction.open"
        :type="sanction.target?.type"
        :nickname="sanction.target?.nickname"
        :reason-error-message="reasonErrorMessage"
        :loading="sanction.loading"
        :error-message="sanction.errorMessage"
        @submit="submitSanction"
        @close="sanction.close"
      />
      <Dialog
        :open="revoke.open"
        title="제재를 해제할까요?"
        confirm-text="해제하기"
        :loading="revoke.loading"
        :error-message="revoke.errorMessage"
        @submit="revoke.submit"
        @close="revoke.close"
        >{{ revoke.target?.nickname }} 님이 다시 채팅을 보낼 수 있어요.</Dialog
      >
    </AdminGuard>
  </main>
</template>
