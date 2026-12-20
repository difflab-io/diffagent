<script lang="ts">
  import { Ark } from '@ark-ui/svelte/factory'
  import { Input, ToggleGroup, ToggleGroupItem } from '@cloudvoyant/helical-svelte'
  import { cn } from '@cloudvoyant/helical-ui'
  import { avatarPickerStyles } from './styles'
  import type { AvatarPickerProps } from './types'

  // Props ---------------------------------------------------------------------
  let {
    avatars,
    selectedId,
    previewSvg,
    primaryColor,
    secondaryColor,
    primarySwatches,
    secondarySwatches,
    onSelectAvatar,
    onPrimaryColorChange,
    onSecondaryColorChange,
    class: className = '',
  }: AvatarPickerProps = $props()

  // State ---------------------------------------------------------------------
  const selectedName = $derived(avatars.find((item) => item.id === selectedId)?.name ?? selectedId)
</script>

<Ark
  as="section"
  class={cn(avatarPickerStyles.root(), className)}
  data-slot="avatar-picker"
  data-testid="avatar-picker"
>
  <div class="flex items-center gap-3">
    <div
      class="flex size-14 shrink-0 items-center justify-center rounded-xl bg-muted/50 p-1.5"
      data-testid="avatar-picker-preview"
    >
      <!-- eslint-disable-next-line svelte/no-at-html-tags -->
      {@html previewSvg}
    </div>
    <div class="min-w-0 flex-1">
      <p class="truncate text-xs font-semibold text-foreground" data-testid="avatar-selected-name">
        {selectedName}
      </p>
      <div class="mt-1 flex items-center gap-2.5 font-mono text-[10px] text-muted-foreground">
        <span class="inline-flex items-center gap-1">
          <span
            class="inline-block size-2.5 rounded-xs border border-border"
            style="background-color: {primaryColor};"
          ></span>
          {primaryColor}
        </span>
        <span class="inline-flex items-center gap-1">
          <span
            class="inline-block size-2.5 rounded-xs border border-border"
            style="background-color: {secondaryColor};"
          ></span>
          {secondaryColor}
        </span>
      </div>
    </div>
  </div>

  <ToggleGroup
    value={[selectedId]}
    multiple={false}
    aria-label="Pixel-art avatars"
    data-testid="avatar-picker-grid"
    class="grid grid-cols-8 gap-1 rounded-lg bg-muted/35 p-1.5"
    onValueChange={({ value: next }) => {
      const picked = next[0]
      if (picked) onSelectAvatar(picked)
    }}
  >
    {#each avatars as avatar (avatar.id)}
      <ToggleGroupItem
        value={avatar.id}
        variant="default"
        size="sm"
        title={avatar.name}
        aria-label={avatar.name}
        data-testid="avatar-option-{avatar.id}"
        class="h-8 w-full justify-center rounded-md p-0.5 hover:bg-background/70 data-[state=on]:bg-background data-[state=on]:ring-1 data-[state=on]:ring-foreground/30 data-[state=on]:shadow-xs"
      >
        <!-- eslint-disable-next-line svelte/no-at-html-tags -->
        {@html avatar.svg}
      </ToggleGroupItem>
    {/each}
  </ToggleGroup>

  <div class="flex flex-col gap-1.5">
    <div class="flex items-center justify-between gap-2">
      <span class="text-xs font-medium text-muted-foreground">Primary color</span>
      <Input
        size="sm"
        type="text"
        aria-label="Primary hex color"
        data-testid="avatar-primary-hex"
        class="h-6 w-20 px-1.5 font-mono text-[10px]"
        value={primaryColor}
        oninput={(event) => onPrimaryColorChange(event.currentTarget.value)}
      />
    </div>
    <ToggleGroup
      value={[primaryColor.toLowerCase()]}
      multiple={false}
      aria-label="Primary color swatches"
      class="flex flex-wrap items-center gap-1.5"
      onValueChange={({ value: next }) => {
        if (next[0]) onPrimaryColorChange(next[0])
      }}
    >
      {#each primarySwatches as swatch (swatch.hex)}
        {@const selected = primaryColor.toLowerCase() === swatch.hex.toLowerCase()}
        <ToggleGroupItem
          value={swatch.hex.toLowerCase()}
          variant="default"
          size="sm"
          aria-label="Primary {swatch.name}"
          title={swatch.name}
          data-testid="avatar-primary-swatch-{swatch.name.toLowerCase()}"
          class="size-6 min-w-0 rounded-full p-0 hover:bg-transparent {selected
            ? 'ring-2 ring-foreground ring-offset-2 ring-offset-background'
            : ''}"
        >
          <span class="block size-4.5 rounded-full" style="background-color: {swatch.hex};"></span>
        </ToggleGroupItem>
      {/each}
    </ToggleGroup>
  </div>

  <div class="flex flex-col gap-1.5">
    <div class="flex items-center justify-between gap-2">
      <span class="text-xs font-medium text-muted-foreground">Secondary color</span>
      <Input
        size="sm"
        type="text"
        aria-label="Secondary hex color"
        data-testid="avatar-secondary-hex"
        class="h-6 w-20 px-1.5 font-mono text-[10px]"
        value={secondaryColor}
        oninput={(event) => onSecondaryColorChange(event.currentTarget.value)}
      />
    </div>
    <ToggleGroup
      value={[secondaryColor.toLowerCase()]}
      multiple={false}
      aria-label="Secondary color swatches"
      class="flex flex-wrap items-center gap-1.5"
      onValueChange={({ value: next }) => {
        if (next[0]) onSecondaryColorChange(next[0])
      }}
    >
      {#each secondarySwatches as swatch (swatch.hex)}
        {@const selected = secondaryColor.toLowerCase() === swatch.hex.toLowerCase()}
        <ToggleGroupItem
          value={swatch.hex.toLowerCase()}
          variant="default"
          size="sm"
          aria-label="Secondary {swatch.name}"
          title={swatch.name}
          data-testid="avatar-secondary-swatch-{swatch.name.toLowerCase()}"
          class="size-6 min-w-0 rounded-full p-0 hover:bg-transparent {selected
            ? 'ring-2 ring-foreground ring-offset-2 ring-offset-background'
            : ''}"
        >
          <span class="block size-4.5 rounded-full" style="background-color: {swatch.hex};"></span>
        </ToggleGroupItem>
      {/each}
    </ToggleGroup>
  </div>
</Ark>
