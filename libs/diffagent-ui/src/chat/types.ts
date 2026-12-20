import type { Snippet } from 'svelte'

/** Collapsible execution step rendered inside an assistant message. */
export interface ChatStepItem {
  id: string
  kind: 'tool' | 'generation' | 'retriever'
  label: string
  summary: string
  durationMs: number
  status: 'running' | 'completed' | 'error'
}

/** Inline tool approval request rendered inside `ApprovalCard`. */
export interface ChatApprovalItem {
  id: string
  connectorLabel: string
  toolName: string
  argumentsJson: string
  status: 'pending' | 'allow_once' | 'always_allow' | 'deny'
}

/** Props for the inline `UnreadDivider` horizontal separator. */
export interface UnreadDividerProps {
  /** Label shown inside the divider (default `New messages`). */
  label?: string
  /** Optional class override. */
  class?: string
}

/** Props for the floating `ScrollToBottomButton` pill anchored above the composer. */
export interface ScrollToBottomButtonProps {
  /** Whether the button is visible (true when the user scrolled up from bottom). */
  visible: boolean
  /** Count of newly arrived messages while scrolled up. */
  unreadCount?: number
  /** Click callback jumping the message viewport back to bottom. */
  onclick: () => void
  /** Optional class override. */
  class?: string
}

/** Props for the inline `ApprovalCard` tool gate control. */
export interface ApprovalCardProps {
  /** Approval gate metadata and current decision state. */
  approval: ChatApprovalItem
  /** Whether a resolution request is currently submitting. */
  busy?: boolean
  /** Callback invoked when the user clicks Allow once, Always allow, or Deny. */
  onDecide: (decision: 'allow_once' | 'always_allow' | 'deny') => void
  /** Optional class override. */
  class?: string
}

/** Props for the `ChatMessage` bubble/card primitive. */
export interface ChatMessageProps {
  /** Unique message identifier. */
  id: string
  /** Sender role controlling alignment and card framing. */
  role: 'user' | 'assistant' | 'system'
  /** Display author name. */
  author: string
  /** Formatted timestamp string (for example `19:38`). */
  timestamp: string
  /** Raw text content (rendered as plain text when `renderedHtml` is omitted). */
  content: string
  /** Optional pre-sanitized HTML rendered inside assistant replies. */
  renderedHtml?: string | null
  /** Whether tokens are still actively streaming into this message. */
  streaming?: boolean
  /** Optional turn duration badge (for example `1.42s`). */
  durationLabel?: string | null
  /** Optional token count badge (for example `2,840 tok`). */
  tokensLabel?: string | null
  /** Optional cost badge (for example `$0.0041`). */
  costLabel?: string | null
  /** Collapsible execution steps attached to the message. */
  steps?: readonly ChatStepItem[]
  /** Optional avatar snippet rendered in assistant headers. */
  avatar?: Snippet
  /** Optional trailing content snippet (for example `ApprovalCard`). */
  footer?: Snippet
  /** Optional class override. */
  class?: string
}

/** Props for the bottom `ChatComposer` input bar. */
export interface ChatComposerProps {
  /** Controlled draft prompt string. */
  value: string
  /** Callback invoked as the user types. */
  onInput: (value: string) => void
  /** Callback invoked when the user submits a non-empty prompt. */
  onSubmit: () => void
  /** Optional callback invoked when the user clicks Stop during streaming. */
  onCancel?: () => void
  /** Input placeholder text. */
  placeholder?: string
  /** Whether a response is currently streaming. */
  streaming?: boolean
  /** Whether composer input is disabled. */
  disabled?: boolean
  /** Optional footer metadata badges (model name, enabled connectors). */
  meta?: Snippet
  /** Optional class override. */
  class?: string
}
