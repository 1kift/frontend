<script setup>
// 배지 (DESIGN.md badge). 상태를 글자로 구분한다: <Badge>진행 중</Badge>. 평소 상태에는 붙이지 않는다.
</script>

<template>
  <span
    class="inline-flex items-center rounded-full bg-tertiary-container px-space-sm py-space-xs font-label-badge text-label-badge whitespace-nowrap text-on-tertiary-container"
  >
    <slot />
  </span>
</template>
