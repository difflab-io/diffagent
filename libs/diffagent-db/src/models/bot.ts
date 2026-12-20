import { defineModel } from 'tsutils/model'
import { z } from 'zod'
import { SAFE_SLUG_PATTERN, slugifyIdentifier, toolGatePolicySchema } from './common.js'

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

/** Per-bot connector enablement and tool policy map. */
export const botConnectionPolicySchema = z.strictObject({
  connectorId: z.string().min(1),
  enabled: z.boolean(),
  tools: z.record(z.string().min(1), toolGatePolicySchema),
})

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

// Types -----------------------------------------------------------------------
export type AvatarShape = z.infer<typeof avatarShapeSchema>
export type AvatarSpec = z.infer<typeof avatarSpecSchema>
export type BotConnectionPolicy = z.infer<typeof botConnectionPolicySchema>
export type BotRecord = z.infer<typeof botRecordSchema>
export type CreateBotInput = z.infer<typeof createBotInputSchema>
export type UpdateBotInput = z.infer<typeof updateBotInputSchema>
export type BotSkillRecord = z.infer<typeof botSkillRecordSchema>

// API -------------------------------------------------------------------------
/** Domain model definition for persisted `BotRecord` entities. */
export const BotModel = defineModel({
  schema: botRecordSchema,
  methods: {
    /** Derive a validated filesystem-safe slug from a bot display name. */
    slugify: slugifyIdentifier,
  },
})

/** Domain model definition for filesystem-backed `BotSkillRecord` entries. */
export const BotSkillModel = defineModel({
  schema: botSkillRecordSchema,
})
