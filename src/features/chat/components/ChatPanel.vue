<script setup>
import { computed, ref, watch } from 'vue'
import Button from '@/shared/ui/Button.vue'
import ErrorNotice from '@/shared/ui/ErrorNotice.vue'
import ChatComposer from './ChatComposer.vue'
import ChatMessageList from './ChatMessageList.vue'
import ChatSanctionList from './ChatSanctionList.vue'

const props = defineProps({
  messages: { type: Array, required: true },
  modelValue: { type: String, required: true },
  dismissible: { type: Boolean, default: false },
  isAdmin: { type: Boolean, default: false },
  sanctionedUsers: { type: Array, default: () => [] },
  hasNext: { type: Boolean, default: false },
  loading: { type: Boolean, default: false },
  errorMessage: { type: String, default: null },
})

const emit = defineEmits(['update:modelValue', 'submit', 'close', 'select', 'loadMore', 'retry'])
const admin = computed(() => props.isAdmin === true)
const showingSanctions = ref(false)

function showChat() {
  if (showingSanctions.value) emit('select', null)
  showingSanctions.value = false
}

watch(admin, showChat)
</script>

<template>
  <section class="flex h-full min-h-0 flex-col overflow-hidden rounded-md bg-surface-container text-on-surface">
    <header class="flex items-center justify-between gap-space-md border-b border-outline-variant p-space-md">
      <div>
        <h2 class="flex items-center gap-space-sm font-headline-md text-headline-md">
          전체 채팅
          <span v-if="admin" class="inline-flex items-center gap-space-xs rounded-full bg-surface-container-low px-space-sm py-space-xs font-label-badge text-label-badge text-secondary-container">
            <svg aria-hidden="true" viewBox="0 0 24 24" class="size-4 fill-none stroke-current" stroke-width="2">
              <path d="M12 3 4 6v6c0 4 4 7 8 9 4-2 8-5 8-9V6zM8 12l3 3 5-6" />
            </svg>
            관리자
          </span>
        </h2>
        <p v-if="!admin" class="mt-space-xs font-body-sm text-body-sm text-on-surface-variant">
          이벤트에 참여한 모두와 대화해요.
        </p>
      </div>
      <Button
        v-if="dismissible"
        variant="secondary"
        autofocus
        class="shrink-0"
        @click="emit('close')"
      >
        닫기
      </Button>
    </header>

    <div
      v-if="admin"
      role="group"
      aria-label="채팅 화면"
      class="grid grid-cols-2 gap-space-xs border-b border-outline-variant p-space-sm font-body-md text-body-md"
    >
      <button
        type="button"
        :aria-pressed="!showingSanctions"
        class="rounded py-space-sm text-on-surface-variant hover:bg-surface-container-high aria-pressed:bg-surface-container-highest aria-pressed:text-secondary-container"
        @click="showChat"
      >채팅</button>
      <button
        type="button"
        :aria-pressed="showingSanctions"
        class="flex items-center justify-center gap-space-sm rounded py-space-sm text-on-surface-variant hover:bg-surface-container-high aria-pressed:bg-surface-container-highest aria-pressed:text-secondary-container"
        @click="showingSanctions = true"
      >
        제재 사용자
        <span v-if="!errorMessage && !loading" class="rounded-full bg-surface-container-low px-space-sm py-space-xs font-label-badge text-label-badge">
          {{ sanctionedUsers.length }}명{{ hasNext ? '+' : '' }}
        </span>
      </button>
    </div>
    <section
      v-if="admin && showingSanctions"
      aria-label="제재 사용자"
      class="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-surface-container-low p-space-md"
    >
      <p v-if="loading && !sanctionedUsers.length" role="status">제재 목록을 불러오고 있어요.</p>
      <ErrorNotice v-else-if="errorMessage" :error-message="errorMessage" retry-label="다시 시도" @retry="emit('retry')" />
      <ChatSanctionList
        v-else
        :users="sanctionedUsers"
        :has-next="hasNext"
        :loading="loading"
        @select="emit('select', $event)"
        @load-more="emit('loadMore')"
      />
    </section>
    <template v-else>
      <ChatMessageList :messages="messages" />
      <ChatComposer
        :model-value="modelValue"
        @update:model-value="emit('update:modelValue', $event)"
        @submit="emit('submit', $event)"
      />
    </template>
  </section>
</template>
