<script setup>
// 확인 창 (DESIGN.md "확인 창"). 되돌리기 어려운 행동 전에 묻는다. 여닫는 것은 open이 정하고, 창은 close로 알리기만 한다.
// <Dialog :open="open" title="상품을 삭제할까요?" confirm-text="삭제하기" :loading="deleting" :error-message="errorMessage"
//   @submit="remove" @close="open = false">이벤트에서 더는 고를 수 없어요.</Dialog>
import { onMounted, useId, useTemplateRef, watch } from 'vue'
import Button from './Button.vue'
import ErrorNotice from './ErrorNotice.vue'

const props = defineProps({
  open: { type: Boolean, required: true },
  title: { type: String, required: true }, // 묻는 문장
  confirmText: { type: String, required: true }, // 행동 버튼 문구
  loading: { type: Boolean, default: false },
  errorMessage: { type: String, default: null },
})
const emit = defineEmits(['submit', 'close'])

const id = useId()
const dialog = useTemplateRef('dialog')

// 포커스를 창 안에 가두고, 닫을 때 연 버튼으로 돌려주는 것은 브라우저의 showModal()이 한다.
function sync() {
  if (props.open && !dialog.value.open) dialog.value.showModal()
  else if (!props.open && dialog.value.open) dialog.value.close()
}
onMounted(sync)
watch(() => props.open, sync, { flush: 'post' })

function requestClose() {
  if (!props.loading) emit('close')
}

// Esc를 거듭 누르면 브라우저가 cancel을 막지 못하게 하고 창을 닫는다. 그때는 onNativeClose가 맡는다.
function onCancel(event) {
  if (!event.cancelable) return
  event.preventDefault()
  requestClose()
}

// open을 바꾸지 않았는데 창이 닫혔다. 요청 중이면 다시 연다.
function onNativeClose() {
  if (!props.open) return
  if (props.loading) sync()
  else emit('close')
}
</script>

<template>
  <dialog
    ref="dialog"
    :aria-labelledby="`${id}-title`"
    :aria-describedby="`${id}-body`"
    class="m-auto w-md rounded-md bg-surface-container p-space-lg text-on-surface backdrop:bg-surface-container-lowest/80"
    @cancel="onCancel"
    @close="onNativeClose"
  >
    <!-- dialog에 flex를 주면 닫혀 있을 때도 보여서 안쪽에서 배치한다. 좁은 화면의 좌우 여백은 브라우저 기본 max-width가 남긴다. -->
    <div class="flex flex-col gap-space-lg">
      <div class="flex flex-col gap-space-sm">
        <h2 :id="`${id}-title`" class="font-headline-md text-headline-md">{{ title }}</h2>
        <div :id="`${id}-body`" class="font-body-md text-body-md">
          <slot />
        </div>
      </div>
      <ErrorNotice v-if="errorMessage" :error-message="errorMessage" />
      <div class="flex justify-end gap-space-sm">
        <Button variant="secondary" autofocus :disabled="loading" @click="requestClose">취소</Button>
        <Button variant="secondary" :loading="loading" @click="emit('submit')">
          <span class="text-error">{{ confirmText }}</span>
        </Button>
      </div>
    </div>
  </dialog>
</template>
