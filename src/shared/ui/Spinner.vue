<script setup>
// 요청 중 표시. 색은 글자색을 따른다 (다른 색은 class="text-<토큰>"). 무엇을 기다리는지는 옆의 글자로 알린다.
const SIZE_CLASS = { sm: 'size-5', md: 'size-8' }

defineProps({
  size: { type: String, default: 'sm', validator: (value) => ['sm', 'md'].includes(value) },
})
</script>

<template>
  <span
    aria-hidden="true"
    class="shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent"
    :class="SIZE_CLASS[size]"
  ></span>
</template>
