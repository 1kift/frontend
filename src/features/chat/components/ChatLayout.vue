<script setup>
// 페이지 내용 옆에 채팅을 둔다 (DESIGN.md "채팅"). 1024px보다 넓으면 오른쪽에 늘 보이고, 좁으면 버튼으로 하단 시트를 연다.
// 기본 슬롯은 페이지 내용, chat 슬롯은 ChatPanel이다: <template #chat="{ dismissible, close }">
import { computed, nextTick, onMounted, onUnmounted, ref, useTemplateRef, watch } from 'vue'
import Button from '@/shared/ui/Button.vue'

const emit = defineEmits(['toggle']) // 채팅이 보이는지. 처음에도 한 번 알린다. 보일 때만 채팅 서버에 연결한다

const desktop = window.matchMedia('(width > 1024px)')
const isDesktop = ref(desktop.matches)
const sheetOpen = ref(false)
const visible = computed(() => isDesktop.value || sheetOpen.value)
const dialog = useTemplateRef('dialog')
const openButton = useTemplateRef('openButton')

watch(visible, (value) => emit('toggle', value), { immediate: true })

// 창을 먼저 연다. 닫힌 창 안에서는 높이가 0이라 채팅 목록이 맨 아래로 내려가지 못한다.
async function openSheet() {
  dialog.value.showModal()
  sheetOpen.value = true
  await nextTick()
  dialog.value?.querySelector('[autofocus]')?.focus()
}

function closeSheet() {
  dialog.value.close()
}

function onSheetClosed() {
  sheetOpen.value = false
  openButton.value?.$el.focus()
}

function onViewportChange({ matches }) {
  if (dialog.value?.open) dialog.value.close()
  sheetOpen.value = false
  isDesktop.value = matches
}

onMounted(() => desktop.addEventListener('change', onViewportChange))
onUnmounted(() => desktop.removeEventListener('change', onViewportChange))
</script>

<template>
  <div class="grid grid-cols-12 items-start gap-gutter md:gap-gutter-desktop">
    <div :class="isDesktop ? 'col-span-8' : 'col-span-full'" class="flex min-w-0 flex-col gap-space-md">
      <Button
        v-if="!isDesktop"
        ref="openButton"
        variant="secondary"
        aria-haspopup="dialog"
        class="self-end"
        @click="openSheet"
      >
        채팅 열기
      </Button>
      <slot />
    </div>

    <aside
      v-if="isDesktop"
      aria-label="전체 채팅"
      class="sticky top-space-lg col-span-4 h-chat-dock overflow-hidden rounded-xl border border-outline-variant"
    >
      <slot name="chat" :dismissible="false" :close="closeSheet" />
    </aside>

    <dialog
      v-else
      ref="dialog"
      aria-label="전체 채팅"
      class="fixed inset-x-0 top-auto bottom-0 m-0 h-3/4 max-h-dvh w-full max-w-full overflow-hidden rounded-md border border-outline-variant bg-surface-container text-on-surface backdrop:bg-surface-dim/80"
      @close="onSheetClosed"
    >
      <slot v-if="sheetOpen" name="chat" :dismissible="true" :close="closeSheet" />
    </dialog>
  </div>
</template>
