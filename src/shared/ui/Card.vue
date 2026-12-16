<script setup>
// 카드 (DESIGN.md card, card-inset). inset은 카드 안쪽 칸이나 목록의 한 줄에 쓴다.
// 안의 배치는 class로 준다: <Card as="section" class="flex flex-col gap-space-lg">. 색, 여백, 모서리는 덮어쓰지 않는다.
const VARIANT_CLASS = {
  default: 'bg-surface-container p-space-lg md:p-space-xl',
  inset: 'bg-surface-container-low p-space-md',
}

defineProps({
  variant: { type: String, default: 'default', validator: (value) => ['default', 'inset'].includes(value) },
  // 의미에 맞는 태그. section, article에는 aria-labelledby나 aria-label로 이름을 붙인다
  as: {
    type: String,
    default: 'div',
    validator: (value) => ['div', 'section', 'article', 'li', 'dl'].includes(value),
  },
})
</script>

<template>
  <component :is="as" class="rounded-md text-on-surface" :class="VARIANT_CLASS[variant]">
    <slot />
  </component>
</template>
