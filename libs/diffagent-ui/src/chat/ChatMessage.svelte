<script lang="ts">
  import { Ark } from '@ark-ui/svelte/factory'
  import { Badge, CopyButton, HStack } from '@cloudvoyant/helical-svelte'
  import { cn } from '@cloudvoyant/helical-ui'
  import ChevronRight from 'lucide-svelte/icons/chevron-right'
  import { chatStyles } from './styles'
  import type { ChatMessageProps } from './types'

  // Props ---------------------------------------------------------------------
  let {
    id,
    role,
    author,
    timestamp,
    content,
    renderedHtml = null,
    streaming = false,
    durationLabel = null,
    tokensLabel = null,
    costLabel = null,
    steps = [],
    avatar,
    footer,
    class: className = '',
  }: ChatMessageProps = $props()

  // State ---------------------------------------------------------------------
  let stepsOpen = $state(false)
</script>

<Ark
  as="article"
  class={cn(chatStyles.messageRow({ role }), className)}
  data-slot="chat-message"
  data-message-id={id}
  data-role={role}
  data-streaming={streaming ? 'true' : 'false'}
>
  {#if role === 'user'}
    <div class="flex max-w-[76%] flex-col items-end gap-1">
      <div class={chatStyles.userBubble()} data-testid="msg-content-{id}">
        <p class="whitespace-pre-wrap break-words">{content}</p>
      </div>
      <time
        class="px-1 font-mono text-[10px] tabular-nums text-muted-foreground/70 opacity-0 transition-opacity group-hover:opacity-100"
      >
        {timestamp}
      </time>
    </div>
  {:else if role === 'system'}
    <div class={chatStyles.systemBlock()} data-testid="msg-content-{id}">
      <p class="whitespace-pre-wrap">{content}</p>
    </div>
  {:else}
    <div class={chatStyles.assistantBlock()}>
      {#if avatar}
        <div class="mt-0.5 shrink-0">
          {@render avatar()}
        </div>
      {/if}

      <div class="min-w-0 flex-1">
        <header class="mb-1 flex items-center gap-2">
          <span class="truncate text-[13px] font-semibold text-foreground">{author}</span>
          <time class="shrink-0 font-mono text-[10px] tabular-nums text-muted-foreground/80">
            {timestamp}
          </time>
        </header>

        {#if steps.length > 0}
          <div class="mb-2" data-testid="msg-steps-{id}">
            <button
              type="button"
              class="inline-flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground"
              aria-expanded={stepsOpen}
              onclick={() => {
                stepsOpen = !stepsOpen
              }}
            >
              <ChevronRight
                size={12}
                class="transition-transform {stepsOpen ? 'rotate-90' : 'rotate-0'}"
              />
              <span>{steps.length} execution {steps.length === 1 ? 'step' : 'steps'}</span>
            </button>

            {#if stepsOpen}
              <ul class="mt-1.5 flex flex-col gap-1 rounded-lg bg-muted/45 px-3 py-2">
                {#each steps as step (step.id)}
                  <li class="flex items-center justify-between gap-3 py-0.5 text-[11px]">
                    <HStack class="min-w-0 items-center gap-2">
                      <Badge
                        variant="subtle"
                        color="secondary"
                        size="xs"
                        class="font-mono uppercase"
                      >
                        {step.kind}
                      </Badge>
                      <span class="font-mono font-medium text-foreground">{step.label}</span>
                      <span class="truncate text-muted-foreground">{step.summary}</span>
                    </HStack>
                    <span class="shrink-0 font-mono text-[10px] tabular-nums text-muted-foreground">
                      {step.status === 'running' ? '…' : `${step.durationMs}ms`}
                    </span>
                  </li>
                {/each}
              </ul>
            {/if}
          </div>
        {/if}

        <div
          class="prose-chat text-[14px] leading-6 break-words [&_code]:rounded [&_code]:bg-muted [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[12px] [&_p+p]:mt-2.5 [&_pre]:mt-2.5 [&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:border [&_pre]:border-border/70 [&_pre]:bg-muted/45 [&_pre]:p-3 [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_ul]:mt-2 [&_ul]:list-disc [&_ul]:pl-5"
          data-testid="msg-content-{id}"
        >
          {#if renderedHtml}
            <!-- eslint-disable-next-line svelte/no-at-html-tags -->
            {@html renderedHtml}
          {:else}
            <p class="whitespace-pre-wrap">{content}</p>
          {/if}
          {#if streaming}
            <span
              class="ml-1 inline-block h-3.5 w-1.5 animate-pulse rounded-xs bg-primary align-middle"
              aria-label="Streaming response"
            ></span>
          {/if}
        </div>

        {#if !streaming && (content || durationLabel || tokensLabel || costLabel)}
          <div
            class="mt-2 flex flex-wrap items-center gap-2 text-muted-foreground/80 transition-opacity"
          >
            {#if content}
              <CopyButton
                value={content}
                label="Copy reply"
                class="size-6 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground [&_svg]:size-3.5"
              />
            {/if}
            {#if durationLabel}
              <span class="font-mono text-[11px] tabular-nums" data-testid="msg-duration-{id}">
                {durationLabel}
              </span>
            {/if}
            {#if tokensLabel}
              <span class="font-mono text-[11px] tabular-nums" data-testid="msg-tokens-{id}">
                {tokensLabel}
              </span>
            {/if}
            {#if costLabel}
              <span class="font-mono text-[11px] tabular-nums" data-testid="msg-cost-{id}">
                {costLabel}
              </span>
            {/if}
          </div>
        {/if}

        {#if footer}
          {@render footer()}
        {/if}
      </div>
    </div>
  {/if}
</Ark>
