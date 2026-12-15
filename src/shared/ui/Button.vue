<script setup>
// 버튼 (DESIGN.md button-primary, button-secondary). primary는 화면마다 가장 중요한 행동 하나에만 쓴다.
// 누르면 네이티브 click이 간다: <Button @click="...">. to를 주면 같은 모양의 링크(RouterLink)가 된다.
// 폭은 primary가 꽉 차고 secondary는 글자만큼이다. 바꾸려면 class="w-full"처럼 준다.
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import Spinner from './Spinner.vue'

const props = defineProps({
  variant: { type: String, default: 'primary', validator: (value) => ['primary', 'secondary'].includes(value) },
  type: { type: String, default: 'button', validator: (value) => ['button', 'submit'].includes(value) },
  to: { type: [String, Object], default: null }, // 링크로 쓸 때의 경로. loading, disabled는 버튼에만 쓴다
  loading: { type: Boolean, default: false },
  loadingText: { type: String, default: null }, // 요청 중 문구. 없으면 원래 문구를 그대로 둔다
  disabled: { type: Boolean, default: false },
})

const VARIANT_CLASS = {
  primary: {
    shape: 'flex h-14 w-full rounded-md px-space-md',
    color:
      'bg-primary-container text-on-primary-container shadow-glow-primary hover:shadow-glow-primary-strong active:scale-97 aria-busy:cursor-progress aria-busy:hover:shadow-glow-primary',
    text: 'font-label-numeric text-label-numeric',
  },
  secondary: {
    shape: 'inline-flex h-12 rounded px-space-lg',
    color:
      'bg-surface-container-high text-on-surface hover:bg-surface-container-highest aria-busy:cursor-progress aria-busy:hover:bg-surface-container-high',
    text: 'font-label-badge text-label-badge',
  },
}
const DISABLED_COLOR = 'cursor-not-allowed bg-surface-container-highest text-on-surface-variant'

const style = computed(() => VARIANT_CLASS[props.variant])
// 요청 중에는 모양은 그대로 두고 누를 수만 없게 한다.
const colorClass = computed(() => (props.disabled && !props.loading ? DISABLED_COLOR : style.value.color))
// primary의 글자는 커서 긴 요청 중 문구는 작은 글자로 쓴다 (좁은 화면에서 한 줄 유지).
const textClass = computed(() =>
  props.loading && props.loadingText && props.variant === 'primary' ? 'font-body-lg text-body-lg' : style.value.text,
)
const elementProps = computed(() =>
  props.to
    ? { to: props.to }
    : { type: props.type, disabled: props.loading || props.disabled, 'aria-busy': props.loading },
)
</script>

<template>
  <component
    :is="to ? RouterLink : 'button'"
    v-bind="elementProps"
    class="items-center justify-center gap-space-sm transition"
    :class="[style.shape, colorClass]"
  >
    <Spinner v-if="loading" />
    <span :class="textClass">
      <template v-if="loading && loadingText">{{ loadingText }}</template>
      <slot v-else />
    </span>
  </component>
</template>
