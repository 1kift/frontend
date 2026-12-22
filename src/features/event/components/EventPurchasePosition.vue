<script setup>
import { shallowRef, watch } from 'vue'

const props = defineProps({
  open: { type: Boolean, required: true },
  visible: { type: Boolean, required: true },
})

// 부모의 이벤트 ID가 바뀔 때만 새로 만든다. 창 크기 변경과 재입고는 처음 뽑은 위치를 유지한다.
const spot = shallowRef(null)
watch(
  () => props.open && props.visible,
  (show) => {
    if (show && !spot.value) spot.value = { x: `${Math.random() * 100}%`, y: `${Math.random() * 100}%` }
  },
  { immediate: true },
)
</script>

<template>
  <slot v-if="!visible" name="unavailable" />
  <slot v-else-if="!open" />
  <div v-else class="min-h-14">
    <p role="status" class="font-body-md text-body-md text-on-surface-variant">
      화면에 나타난 구매 버튼을 눌러 주세요.
    </p>
    <div class="pointer-events-none fixed inset-space-sm z-10">
      <div class="purchase-position pointer-events-auto absolute w-max max-w-full">
        <slot />
      </div>
    </div>
  </div>
</template>

<style scoped>
/* 화면과 버튼의 같은 비율 지점을 맞추면 버튼 크기가 바뀌어도 가장자리를 벗어나지 않는다. */
.purchase-position {
  left: v-bind('spot?.x');
  top: v-bind('spot?.y');
  translate: calc(-1 * v-bind('spot?.x')) calc(-1 * v-bind('spot?.y'));
}
</style>
