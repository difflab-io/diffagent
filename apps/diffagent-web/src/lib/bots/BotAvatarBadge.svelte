<script lang="ts">
  import { renderAvatarSvg } from 'diffagent-avatar'
  import type { AvatarSpec } from 'diffagent-db'

  // Props ---------------------------------------------------------------------
  interface BotAvatarBadgeProps {
    name: string
    avatar: AvatarSpec
    size?: 'sm' | 'md' | 'lg'
  }
  let { name, avatar, size = 'md' }: BotAvatarBadgeProps = $props()

  // State ---------------------------------------------------------------------
  const pixelSize = $derived(size === 'sm' ? 22 : size === 'lg' ? 48 : 32)
  const containerClass = $derived(
    size === 'sm'
      ? 'h-6 w-6 rounded-lg'
      : size === 'lg'
        ? 'h-14 w-14 rounded-2xl'
        : 'h-9 w-9 rounded-xl',
  )
  const svgMarkup = $derived(
    renderAvatarSvg(
      {
        id: avatar.id,
        primaryColor: avatar.primaryColor,
        secondaryColor: avatar.secondaryColor,
      },
      pixelSize,
    ),
  )
</script>

<span
  class="inline-flex shrink-0 items-center justify-center overflow-hidden border border-border/80 bg-muted/40 shadow-2xs select-none {containerClass}"
  data-slot="bot-avatar-badge"
  data-avatar-id={avatar.id}
  data-primary-color={avatar.primaryColor}
  data-secondary-color={avatar.secondaryColor}
  title={name}
  aria-hidden="true"
>
  <!-- eslint-disable-next-line svelte/no-at-html-tags -->
  {@html svgMarkup}
</span>
