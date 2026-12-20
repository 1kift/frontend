<script setup>
import { onMounted, ref, useTemplateRef, watch } from 'vue'

const props = defineProps({
  messages: { type: Array, required: true },
})

const list = useTemplateRef('list')
const followingLatest = ref(true)

function updateScrollPosition() {
  const { scrollTop, clientHeight, scrollHeight } = list.value
  followingLatest.value = scrollHeight - scrollTop - clientHeight <= 1
}

function scrollToLatest() {
  list.value.scrollTop = list.value.scrollHeight
  followingLatest.value = true
}

function showLatestMessages() {
  list.value.focus({ preventScroll: true })
  scrollToLatest()
}

onMounted(scrollToLatest)
watch(() => props.messages.length, () => {
  if (followingLatest.value) scrollToLatest()
}, { flush: 'post' })
</script>

<template>
  <div class="flex min-h-0 flex-1 flex-col bg-surface-container-low">
    <div
      ref="list"
      role="log"
      aria-label="채팅 메시지"
      tabindex="0"
      class="min-h-0 flex-1 overflow-y-auto overscroll-contain p-space-md focus-visible:outline-offset-0"
      @scroll="updateScrollPosition"
    >
      <p v-if="!messages.length" class="font-body-sm text-body-sm text-on-surface-variant">
        첫 메시지를 보내 보세요.
      </p>
      <ol v-else role="list" class="flex flex-col items-start gap-space-md">
        <li v-for="message in messages" :key="message.id" class="max-w-full">
          <p class="mb-space-xs font-body-sm text-body-sm wrap-anywhere text-on-surface-variant">
            {{ message.nickname }}
          </p>
          <p class="rounded-md bg-surface-container-high px-space-md py-space-sm font-body-sm text-body-sm wrap-anywhere whitespace-pre-wrap">
            {{ message.content }}
          </p>
        </li>
      </ol>
    </div>

    <div v-if="!followingLatest" class="flex justify-center px-space-md pb-space-sm">
      <button
        type="button"
        class="rounded-full bg-surface-container-highest px-space-md py-space-sm font-body-sm text-body-sm text-secondary hover:bg-surface-bright"
        @click="showLatestMessages"
      >
        최신 메시지 보기
      </button>
    </div>
  </div>
</template>
