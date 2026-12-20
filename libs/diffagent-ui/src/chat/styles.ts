import { cva } from 'class-variance-authority'

/** Grouped CVA style definitions for editorial GrokBot+ chat primitives. */
export const chatStyles = {
  messageRow: cva('group flex w-full', {
    variants: {
      role: {
        user: 'justify-end',
        assistant: 'justify-start',
        system: 'justify-center',
      },
    },
    defaultVariants: {
      role: 'assistant',
    },
  }),
  userBubble: cva(
    'max-w-[76%] rounded-2xl rounded-br-md bg-muted px-4 py-2.5 text-[14px] leading-6 text-foreground',
  ),
  assistantBlock: cva(
    'flex w-full max-w-3xl items-start gap-3 text-[14px] leading-6 text-foreground',
  ),
  systemBlock: cva(
    'max-w-xl rounded-xl bg-muted/40 px-3.5 py-2 text-xs leading-relaxed text-muted-foreground',
  ),
  floatingComposer: cva(
    'flex w-full items-end gap-2 rounded-2xl border border-border bg-card/95 px-3.5 py-2.5 shadow-lg backdrop-blur-md transition-colors focus-within:border-foreground/25',
  ),
}
