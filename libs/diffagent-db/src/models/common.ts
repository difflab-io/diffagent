import { z } from 'zod'

// Constants -------------------------------------------------------------------
/** Default low-cost OpenRouter model assigned when a bot omits an explicit model. */
export const DEFAULT_BOT_MODEL = 'deepseek/deepseek-chat-v3-0324'

/** Valid bot and skill slug pattern preventing path traversal or invalid directory names. */
export const SAFE_SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{0,63}$/

/** Credential reference prefix pattern enforcing env or keychain references without plaintext secrets. */
export const CREDENTIAL_REF_PATTERN = /^(?:env|keychain):[A-Za-z0-9_./-]+$/

// Schemas ---------------------------------------------------------------------
/** Supported interaction channels across desktop and external chat integrations. */
export const channelKindSchema = z.enum(['desktop', 'slack', 'discord', 'web'])

/** Per-tool approval policy retained for connector configuration compatibility. */
export const toolGatePolicySchema = z.enum(['allow', 'ask', 'deny'])

/** Token and USD-micros totals aligned with Difflab model usage conventions. */
export const modelUsageTotalsSchema = z.strictObject({
  tokensInput: z.number().int().nonnegative().default(0),
  tokensOutput: z.number().int().nonnegative().default(0),
  tokensCached: z.number().int().nonnegative().default(0),
  costUsdMicros: z.number().int().nonnegative().default(0),
})

// Types -----------------------------------------------------------------------
export type ChannelKind = z.infer<typeof channelKindSchema>
export type ToolGatePolicy = z.infer<typeof toolGatePolicySchema>
export type ModelUsageTotals = z.infer<typeof modelUsageTotalsSchema>

// API -------------------------------------------------------------------------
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
