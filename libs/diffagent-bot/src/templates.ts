// Constants -------------------------------------------------------------------
/** Safe slug pattern forbidding path separators and traversal segments. */
export const SAFE_BOT_SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{0,62}$/

// API -------------------------------------------------------------------------
/**
 * Build starter `SOUL.md` directive content for a newly created bot.
 *
 * @param name - Human-readable bot display name.
 * @returns Starter Markdown directive written to `$DIFFAGENT_HOME/agents/{slug}/SOUL.md`.
 */
export function buildDefaultSoul(name: string): string {
  const displayName = name.trim() || 'Diffagent Bot'
  return [
    `# ${displayName}`,
    '',
    '## Role',
    `You are ${displayName}, a concise and reliable local Diffagent assistant.`,
    '',
    '## Rules',
    '- Cite concrete files, commands, and observed outputs.',
    '- Ask for human approval before mutating external channels or issue trackers.',
    '- Keep replies clear, brief, and directly actionable.',
    '',
  ].join('\n')
}
