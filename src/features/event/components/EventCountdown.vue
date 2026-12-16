<script setup>
// 카운트다운 (DESIGN.md "카운트다운", countdown-tile). role="timer"라서 화면 낭독기가 매초 읽지 않는다.
import { computed, useId } from 'vue'
import { getCountdownParts } from '../model/event.model'

const props = defineProps({
  label: { type: String, required: true }, // 무엇까지 남은 시간인지
  until: { type: Number, required: true }, // 끝나는 시각 (epoch ms)
  now: { type: Number, required: true }, // 서버 기준 현재 시각
})

const labelId = useId()
const tiles = computed(() => {
  const { hours, minutes, seconds } = getCountdownParts(props.until - props.now)
  return [
    { unit: '시간', value: hours },
    { unit: '분', value: minutes },
    { unit: '초', value: seconds },
  ]
})
</script>

<template>
  <div class="flex flex-col gap-space-sm">
    <p :id="labelId" class="font-body-md text-body-md text-on-surface-variant">{{ label }}</p>
    <div role="timer" :aria-labelledby="labelId" class="flex items-center gap-space-sm">
      <template v-for="(tile, index) in tiles" :key="tile.unit">
        <span v-if="index > 0" aria-hidden="true" class="font-label-numeric text-label-numeric text-on-surface-variant"
          >:</span
        >
        <span class="flex flex-1 flex-col items-center gap-space-xs rounded-md bg-surface-container-low py-space-md">
          <span class="font-label-numeric text-label-numeric text-secondary-container tabular-nums">{{ tile.value }}</span>
          <span class="font-label-micro text-label-micro text-on-surface-variant">{{ tile.unit }}</span>
        </span>
      </template>
    </div>
  </div>
</template>
