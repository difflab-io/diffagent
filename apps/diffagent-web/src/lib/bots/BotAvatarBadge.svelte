<script lang="ts">
  import type { AvatarSpec } from 'diffagent-db'

  // Props ---------------------------------------------------------------------
  interface BotAvatarBadgeProps {
    name: string
    avatar: AvatarSpec
    size?: 'sm' | 'md' | 'lg'
  }
  let { name, avatar, size = 'md' }: BotAvatarBadgeProps = $props()

  // State ---------------------------------------------------------------------
  const initials = $derived.by(() => {
    const words = name.trim().split(/\s+/).filter(Boolean)
    if (words.length >= 2) {
      return `${words[0]![0] ?? ''}${words[1]![0] ?? ''}`.toUpperCase()
    }
    return name.trim().slice(0, 2).toUpperCase() || 'DA'
  })

  const sizeClass = $derived(
    size === 'sm' ? 'h-6 w-6 text-[10px]' : size === 'lg' ? 'h-14 w-14 text-lg' : 'h-9 w-9 text-xs',
  )

  const shapeClass = $derived.by(() => {
    switch (avatar.shape) {
      case 'circle':
        return 'rounded-full'
      case 'diamond':
        return 'rounded-md rotate-45'
      case 'hex':
        return 'rounded-lg'
      case 'triangle':
        return 'rounded-md'
      default:
        return 'rounded-xl'
    }
  })

  const innerRotateClass = $derived(avatar.shape === 'diamond' ? '-rotate-45' : '')
</script>

<span
  class="inline-flex shrink-0 items-center justify-center font-semibold text-white shadow-xs select-none {sizeClass} {shapeClass}"
  style="background-color: {avatar.primaryColor}"
  data-slot="bot-avatar-badge"
  data-avatar-id={avatar.id}
  data-avatar-shape={avatar.shape ?? 'squircle'}
  aria-hidden="true"
>
  <span class={innerRotateClass}>{initials}</span>
</span>
