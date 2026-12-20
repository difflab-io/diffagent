import { z } from 'zod'

// Constants -------------------------------------------------------------------
/** Default low-cost OpenRouter model assigned when a bot omits an explicit model. */
export const DEFAULT_BOT_MODEL = 'deepseek/deepseek-chat-v3-0324'

/** Valid bot and skill slug pattern preventing path traversal or invalid directory names. */
export const SAFE_SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{0,63}$/

/** Credential reference prefix pattern enforcing env or keychain references without plaintext secrets. */
export const CREDENTIAL_REF_PATTERN = /^(?:env|keychain):[A-Za-z0-9_./-]+$/

// Schemas ---------------------------------------------------------------------
/** Supported bot appearance shapes before and alongside pixel-art avatars. */
export const avatarShapeSchema = z.enum(['squircle', 'circle', 'diamond', 'hex', 'triangle'])

/** Bot avatar descriptor shared across monogram placeholders and pixel-art avatars. */
export const avatarSpecSchema = z.strictObject({
  id: z.string().min(1),
  primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'primaryColor must be a 6-digit hex color'),
  secondaryColor: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, 'secondaryColor must be a 6-digit hex color'),
  shape: avatarShapeSchema.optional(),
})

/** Per-tool approval policy enforced on connector tool invocations. */
export const toolGatePolicySchema = z.enum(['allow', 'ask', 'deny'])

/** Per-bot connector enablement and tool-level approval gate map. */
export const botConnectionPolicySchema = z.strictObject({
  connectorId: z.string().min(1),
  enabled: z.boolean(),
  tools: z.record(z.string().min(1), toolGatePolicySchema),
})

/** Supported interaction channels across desktop and external chat integrations. */
export const channelKindSchema = z.enum(['desktop', 'slack', 'discord', 'web'])

/** Persisted declarative bot record returned by the persistence contract. */
export const botRecordSchema = z.strictObject({
  id: z.string().regex(SAFE_SLUG_PATTERN),
  slug: z.string().regex(SAFE_SLUG_PATTERN),
  name: z.string().trim().min(1).max(80),
  model: z.string().trim().min(1),
  avatar: avatarSpecSchema,
  soul: z.string(),
  unreadCount: z.number().int().nonnegative(),
  lastReadMessageId: z.string().nullable(),
  connections: z.array(botConnectionPolicySchema),
  createdAt: z.string(),
  updatedAt: z.string(),
})

/** Input payload for creating a declarative bot. */
export const createBotInputSchema = z.strictObject({
  name: z.string().trim().min(1).max(80),
  slug: z.string().regex(SAFE_SLUG_PATTERN).optional(),
  model: z.string().trim().min(1).optional(),
  avatar: avatarSpecSchema.optional(),
  soul: z.string().optional(),
})

/** Input payload for updating bot General configuration or avatar. */
export const updateBotInputSchema = z.strictObject({
  name: z.string().trim().min(1).max(80).optional(),
  model: z.string().trim().min(1).optional(),
  avatar: avatarSpecSchema.optional(),
  soul: z.string().optional(),
})

/** Skill markdown file stored under `$DIFFAGENT_HOME/agents/{slug}/skills/{name}/SKILL.md`. */
export const botSkillRecordSchema = z.strictObject({
  name: z.string().regex(SAFE_SLUG_PATTERN),
  path: z.string().min(1),
  content: z.string(),
  updatedAt: z.string(),
})

/** Collapsible execution step attached to an assistant reply or session turn. */
export const executionStepSchema = z.strictObject({
  id: z.string().min(1),
  kind: z.enum(['tool', 'generation', 'retriever']),
  label: z.string().min(1),
  summary: z.string(),
  durationMs: z.number().int().nonnegative(),
  status: z.enum(['running', 'completed', 'error']),
})

/** User decision resolving an inline tool approval gate. */
export const approvalDecisionSchema = z.enum(['allow_once', 'always_allow', 'deny'])

/** Inline tool approval request attached to a chat message. */
export const approvalRequestSchema = z.strictObject({
  id: z.string().min(1),
  connectorId: z.string().min(1),
  connectorLabel: z.string().min(1),
  toolName: z.string().min(1),
  argumentsJson: z.string(),
  status: z.enum(['pending', 'allow_once', 'always_allow', 'deny']),
  resolvedAt: z.string().nullable(),
})

/** Token and USD-micros totals aligned with Difflab model usage conventions. */
export const modelUsageTotalsSchema = z.strictObject({
  tokensInput: z.number().int().nonnegative().default(0),
  tokensOutput: z.number().int().nonnegative().default(0),
  tokensCached: z.number().int().nonnegative().default(0),
  costUsdMicros: z.number().int().nonnegative().default(0),
})

/** Single chat message inside a bot's persistent desktop stream or session transcript. */
export const chatMessageRecordSchema = z.strictObject({
  id: z.string().min(1),
  botId: z.string().min(1),
  role: z.enum(['user', 'assistant', 'system']),
  author: z.string().min(1),
  content: z.string(),
  createdAt: z.string(),
  durationMs: z.number().int().nonnegative().nullable().default(null),
  usage: modelUsageTotalsSchema.nullable().default(null),
  steps: z.array(executionStepSchema).default([]),
  approval: approvalRequestSchema.nullable().default(null),
})

/** Ordered message feed with unread cursor metadata for a bot. */
export const messageFeedSchema = z.strictObject({
  botId: z.string().min(1),
  messages: z.array(chatMessageRecordSchema),
  unreadCount: z.number().int().nonnegative(),
  firstUnreadId: z.string().nullable(),
})

/** Multi-channel session summary entry displayed in the Sessions list. */
export const sessionSummarySchema = z.strictObject({
  id: z.string().min(1),
  botId: z.string().min(1),
  title: z.string().min(1),
  channel: channelKindSchema,
  channelContext: z.string(),
  participant: z.string().min(1),
  status: z.enum(['active', 'completed', 'error']),
  messageCount: z.number().int().nonnegative(),
  durationMs: z.number().int().nonnegative(),
  tokensInput: z.number().int().nonnegative(),
  tokensOutput: z.number().int().nonnegative(),
  tokensCached: z.number().int().nonnegative(),
  costUsdMicros: z.number().int().nonnegative(),
  startedAt: z.string(),
  updatedAt: z.string(),
})

/** Full session record including ordered transcript messages. */
export const sessionDetailSchema = sessionSummarySchema.extend({
  messages: z.array(chatMessageRecordSchema),
})

/** Filter arguments for listing multi-channel sessions. */
export const sessionFilterSchema = z.strictObject({
  channel: channelKindSchema.optional(),
  query: z.string().optional(),
})

/** Difflab-aligned rollup granularity (`day`, `week`, `month`, `year`). */
export const metricsGranularitySchema = z.enum(['day', 'week', 'month', 'year'])

/** Difflab-aligned numeric counters stored in totals, buckets, and channel breakdowns. */
export const metricsCountersSchema = z.strictObject({
  runs: z.number().default(0),
  succeeded: z.number().default(0),
  failed: z.number().default(0),
  cancelled: z.number().default(0),
  durationMs: z.number().default(0),
  tokensInput: z.number().default(0),
  tokensOutput: z.number().default(0),
  tokensCached: z.number().default(0),
  costUsdMicros: z.number().default(0),
  custom: z.record(z.string(), z.number()).default({}),
})

/** Difflab-aligned per-model token and cost usage row. */
export const modelUsageSchema = z.strictObject({
  harness: z.string().nullable().default(null),
  model: z.string().min(1),
  tokensInput: z.number().int().nonnegative().default(0),
  tokensOutput: z.number().int().nonnegative().default(0),
  tokensCached: z.number().int().nonnegative().default(0),
  costUsdMicros: z.number().int().nonnegative().default(0),
  calls: z.number().int().positive().default(1),
})

/** Recent agent run record returned alongside scoped metrics. */
export const agentRunSummarySchema = z.strictObject({
  id: z.string().min(1),
  botId: z.string().min(1),
  sessionId: z.string().min(1),
  channel: channelKindSchema,
  model: z.string().min(1),
  status: z.enum(['succeeded', 'failed', 'cancelled']),
  durationMs: z.number().int().nonnegative(),
  tokensInput: z.number().int().nonnegative(),
  tokensOutput: z.number().int().nonnegative(),
  tokensCached: z.number().int().nonnegative(),
  costUsdMicros: z.number().int().nonnegative(),
  startedAt: z.string(),
})

/** Top connector tool invocation summary inside scoped metrics. */
export const topToolMetricSchema = z.strictObject({
  tool: z.string().min(1),
  calls: z.number().int().nonnegative(),
  p50DurationMs: z.number().int().nonnegative(),
  errorRate: z.number().min(0).max(1),
})

/** Query input for unified Difflab-aligned `GET /api/metrics`. */
export const metricsQuerySchema = z.strictObject({
  botId: z.string().min(1).optional(),
  channel: channelKindSchema.optional(),
  model: z.string().min(1).optional(),
  granularity: metricsGranularitySchema.default('week'),
  from: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}/, 'from must be YYYY-MM-DD')
    .optional(),
  to: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}/, 'to must be YYYY-MM-DD')
    .optional(),
  format: z.enum(['json', 'csv']).default('json'),
})

/** Response DTO for unified Difflab-aligned `GET /api/metrics`. */
export const metricsResponseSchema = z.strictObject({
  granularity: metricsGranularitySchema,
  scope: z.strictObject({
    botId: z.string().nullable(),
    channel: channelKindSchema.nullable(),
    model: z.string().nullable(),
  }),
  availableModels: z.array(z.string()),
  totals: metricsCountersSchema,
  buckets: z.array(
    z.strictObject({
      bucketStart: z.string(),
      counters: metricsCountersSchema,
    }),
  ),
  byChannel: z.array(
    z.strictObject({
      channel: channelKindSchema,
      counters: metricsCountersSchema,
    }),
  ),
  modelUsage: z.array(modelUsageSchema),
  topTools: z.array(topToolMetricSchema),
  recentRuns: z.array(agentRunSummarySchema),
})

/** Connector categories displayed as filter tabs in the Connectors hub. */
export const connectorCategorySchema = z.enum(['channels', 'tools', 'custom_mcp'])

/** Connection lifecycle state displayed on square connector tiles. */
export const connectorStatusSchema = z.enum(['connected', 'disconnected', 'reconnect_required'])

/** Connector integration record displayed in the Connectors hub and Bot Settings. */
export const connectorRecordSchema = z.strictObject({
  id: z.string().min(1),
  name: z.string().min(1),
  subtitle: z.string(),
  category: connectorCategorySchema,
  status: connectorStatusSchema,
  transport: z.enum(['oauth', 'stdio', 'http']).default('oauth'),
  endpointOrCommand: z.string().nullable().default(null),
  credentialRef: z.string().regex(CREDENTIAL_REF_PATTERN).nullable().default(null),
  tools: z.array(z.string()),
})

/** Input payload for registering a custom MCP server without plaintext secrets. */
export const createCustomMcpInputSchema = z.strictObject({
  name: z.string().trim().min(1).max(80),
  transport: z.enum(['stdio', 'http']),
  endpointOrCommand: z.string().trim().min(1).max(300),
  credentialRef: z
    .string()
    .trim()
    .regex(
      CREDENTIAL_REF_PATTERN,
      'credentialRef must use env:VAR_NAME or keychain:secret-name format',
    ),
})

/** Desktop user settings exposed from the bottom-left account menu. */
export const userSettingsRecordSchema = z.strictObject({
  displayName: z.string().trim().min(1).max(80),
  handle: z.string().trim().min(1).max(40),
  defaultModel: z.string().trim().min(1),
  defaultWritePolicy: toolGatePolicySchema,
  openRouterKeyConfigured: z.boolean(),
  apiBaseUrl: z.string().min(1),
  homeDir: z.string().min(1),
})

// Types -----------------------------------------------------------------------
export type AvatarShape = z.infer<typeof avatarShapeSchema>
export type AvatarSpec = z.infer<typeof avatarSpecSchema>
export type ToolGatePolicy = z.infer<typeof toolGatePolicySchema>
export type BotConnectionPolicy = z.infer<typeof botConnectionPolicySchema>
export type ChannelKind = z.infer<typeof channelKindSchema>
export type BotRecord = z.infer<typeof botRecordSchema>
export type CreateBotInput = z.infer<typeof createBotInputSchema>
export type UpdateBotInput = z.infer<typeof updateBotInputSchema>
export type BotSkillRecord = z.infer<typeof botSkillRecordSchema>
export type ExecutionStep = z.infer<typeof executionStepSchema>
export type ApprovalDecision = z.infer<typeof approvalDecisionSchema>
export type ApprovalRequest = z.infer<typeof approvalRequestSchema>
export type ModelUsageTotals = z.infer<typeof modelUsageTotalsSchema>
export type ChatMessageRecord = z.infer<typeof chatMessageRecordSchema>
export type MessageFeed = z.infer<typeof messageFeedSchema>
export type SessionSummary = z.infer<typeof sessionSummarySchema>
export type SessionDetail = z.infer<typeof sessionDetailSchema>
export type SessionFilter = z.infer<typeof sessionFilterSchema>
export type MetricsGranularity = z.infer<typeof metricsGranularitySchema>
export type MetricsCounters = z.infer<typeof metricsCountersSchema>
export type ModelUsage = z.infer<typeof modelUsageSchema>
export type AgentRunSummary = z.infer<typeof agentRunSummarySchema>
export type TopToolMetric = z.infer<typeof topToolMetricSchema>
export type MetricsQuery = z.infer<typeof metricsQuerySchema>
export type MetricsResponseDto = z.infer<typeof metricsResponseSchema>
export type ConnectorCategory = z.infer<typeof connectorCategorySchema>
export type ConnectorStatus = z.infer<typeof connectorStatusSchema>
export type ConnectorRecord = z.infer<typeof connectorRecordSchema>
export type CreateCustomMcpInput = z.infer<typeof createCustomMcpInputSchema>
export type UserSettingsRecord = z.infer<typeof userSettingsRecordSchema>

// Helpers ---------------------------------------------------------------------
/**
 * Convert a human-readable bot or skill name into a filesystem-safe lowercase slug.
 *
 * @param name - Display name supplied by the user.
 * @returns Lowercase hyphenated slug matching `SAFE_SLUG_PATTERN`.
 * @throws {Error} When `name` contains no alphanumeric characters.
 */
export function slugifyIdentifier(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64)
  if (!SAFE_SLUG_PATTERN.test(slug)) {
    throw new Error(`Invalid identifier "${name}": must contain alphanumeric characters`)
  }
  return slug
}
