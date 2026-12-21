<script setup>
import { onMounted, onUnmounted, ref, useTemplateRef, watch } from 'vue'

const props = defineProps({
  messages: { type: Array, required: true },
  emptyMessage: { type: String, default: null }, // 메시지가 없을 때의 안내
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

function followLatest() {
  if (followingLatest.value) scrollToLatest()
}

// 길이로 보면 안 된다. 보관 개수가 꽉 차면 새 메시지가 와도 길이가 그대로다.
watch(() => props.messages.at(-1)?.id, followLatest, { flush: 'post' })

// 아래에 오류 안내가 뜨거나 화면 키보드가 열려 목록이 줄어들면 마지막 메시지가 가려진다.
const resizeObserver = new ResizeObserver(followLatest)
onMounted(() => {
  scrollToLatest()
  resizeObserver.observe(list.value)
})
onUnmounted(() => resizeObserver.disconnect())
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
      <p v-if="!messages.length" class="font-body-sm text-body-sm text-on-surface-variant">{{ emptyMessage }}</p>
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
