<script setup>
import { ref, useId } from 'vue'
import Button from '@/shared/ui/Button.vue'

defineProps({
  users: { type: Array, required: true },
  hasNext: { type: Boolean, default: false },
  loading: { type: Boolean, default: false },
})

const emit = defineEmits(['select', 'loadMore'])
const expandedId = ref(null)
const prefix = useId()
const labels = { WARNING: '경고', BAN: '정지' }
const reasons = {
  SPAM: '도배',
  ABUSE: '욕설·비방',
  ADVERTISEMENT: '광고',
  PRIVACY: '개인정보 노출',
  OTHER: '기타',
}

function select(id) {
  expandedId.value = id
  emit('select', id)
}
</script>

<template>
  <div>
    <ul v-if="users.length" class="flex flex-col gap-space-md">
      <li
        v-for="user in users"
        :key="user.id"
        class="rounded-md bg-surface-container-high px-space-md py-space-sm font-body-sm text-body-sm"
      >
        <div class="flex flex-wrap items-center gap-space-sm">
          <span class="min-w-0 wrap-anywhere">{{ user.nickname }}</span>
          <span
            class="rounded-full bg-surface-container-low px-space-sm py-space-xs font-label-badge text-label-badge"
            :class="user.type === 'BAN' ? 'text-error' : 'text-secondary-container'"
          >{{ labels[user.type] }}</span>
          <span class="text-on-surface-variant">{{ reasons[user.reason] }}</span>
          <button
            type="button"
            class="ml-auto rounded py-space-xs text-secondary hover:underline"
            :aria-expanded="expandedId === user.id"
            :aria-controls="expandedId === user.id ? prefix + user.id : undefined"
            @click="select(expandedId === user.id ? null : user.id)"
          >
            <span class="sr-only">{{ user.nickname }} 님의 제재 채팅 </span>
            {{ expandedId === user.id ? '원문 닫기' : '원문 보기' }}
          </button>
        </div>
        <div
          v-if="expandedId === user.id"
          :id="prefix + user.id"
          class="mt-space-sm rounded bg-surface-container-low p-space-sm"
        >
          <p v-if="user.loading" role="status">원문을 불러오고 있어요.</p>
          <p v-else-if="user.errorMessage" role="alert" class="text-error">{{ user.errorMessage }}</p>
          <blockquote v-else-if="user.content" class="wrap-anywhere whitespace-pre-wrap">{{ user.content }}</blockquote>
          <p v-else class="text-on-surface-variant">확인할 수 있는 원문이 없어요.</p>
        </div>
      </li>
    </ul>
    <p v-else class="font-body-sm text-body-sm text-on-surface-variant">
      제재 중인 사용자가 없어요.
    </p>
    <Button
      v-if="hasNext"
      variant="secondary"
      :loading="loading"
      loading-text="불러오고 있어요"
      class="mt-space-md w-full"
      @click="emit('loadMore')"
    >
      제재 사용자 더 보기
    </Button>
  </div>
</template>
