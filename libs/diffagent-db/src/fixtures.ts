import {
  DEFAULT_BOT_MODEL,
  type AgentRunSummary,
  type BotRecord,
  type ChatMessageRecord,
  type ConnectorRecord,
  type SessionDetail,
  type TopToolMetric,
  type UserSettingsRecord,
} from './models/index.js'

// Types -----------------------------------------------------------------------
/** Complete deterministic state snapshot used to seed `MockDiffagentDbClient`. */
export interface MockDbSeedState {
  bots: BotRecord[]
  messagesByBot: Record<string, ChatMessageRecord[]>
  sessionsByBot: Record<string, SessionDetail[]>
  runs: AgentRunSummary[]
  topToolsByBot: Record<string, TopToolMetric[]>
  connectors: ConnectorRecord[]
  userSettings: UserSettingsRecord
}

// Helpers ---------------------------------------------------------------------
/**
 * Build default starter `SOUL.md` content for a newly created bot.
 *
 * @param name - Human-readable bot name.
 * @returns Starter Markdown instructions written to `$DIFFAGENT_HOME/agents/{slug}/SOUL.md`.
 */
export function buildDefaultSoul(name: string): string {
  return [
    `# ${name}`,
    '',
    '## Role',
    `You are ${name}, a concise and reliable local Diffagent assistant.`,
    '',
    '## Rules',
    '- Cite concrete files, commands, and observed outputs.',
    '- Ask for human approval before mutating external channels or issue trackers.',
    '- Keep replies clear, brief, and directly actionable.',
    '',
  ].join('\n')
}

/**
 * Create a fresh seeded fixture state for local development and E2E verification.
 *
 * @param options - Optional runtime metadata injected from the local API host.
 * @returns Deeply owned fixture dataset safe for in-memory mutation.
 */
export function createSeededFixtureState(options?: {
  homeDir?: string
  apiBaseUrl?: string
  openRouterKeyConfigured?: boolean
}): MockDbSeedState {
  const homeDir = options?.homeDir ?? '~/.diffagent'
  const apiBaseUrl = options?.apiBaseUrl ?? 'http://127.0.0.1:1422/api'
  const openRouterKeyConfigured = options?.openRouterKeyConfigured ?? false

  const connectors: ConnectorRecord[] = [
    {
      id: 'slack',
      name: 'Slack',
      subtitle: 'difflab-hq',
      category: 'channels',
      status: 'connected',
      transport: 'oauth',
      endpointOrCommand: null,
      credentialRef: 'keychain:diffagent/slack-oauth',
      tools: ['slack.read_thread', 'slack.post_message', 'slack.add_reaction'],
    },
    {
      id: 'discord',
      name: 'Discord',
      subtitle: 'Diffagent Guild',
      category: 'channels',
      status: 'connected',
      transport: 'oauth',
      endpointOrCommand: null,
      credentialRef: 'keychain:diffagent/discord-bot',
      tools: ['discord.read_channel', 'discord.send_reply'],
    },
    {
      id: 'github',
      name: 'GitHub',
      subtitle: 'difflab-io',
      category: 'tools',
      status: 'connected',
      transport: 'oauth',
      endpointOrCommand: null,
      credentialRef: 'keychain:diffagent/github-token',
      tools: ['github.get_pr', 'github.comment_pr'],
    },
    {
      id: 'linear',
      name: 'Linear',
      subtitle: 'Difflab Eng',
      category: 'tools',
      status: 'connected',
      transport: 'oauth',
      endpointOrCommand: null,
      credentialRef: 'env:LINEAR_API_KEY',
      tools: ['linear.search_issues', 'linear.create_issue'],
    },
    {
      id: 'docs-mcp',
      name: 'Docs MCP',
      subtitle: 'Local docs server',
      category: 'custom_mcp',
      status: 'connected',
      transport: 'stdio',
      endpointOrCommand: 'bunx @diffagent/docs-mcp --stdio',
      credentialRef: 'env:DOCS_MCP_TOKEN',
      tools: ['docs-mcp.query_docs'],
    },
    {
      id: 'analytics-db',
      name: 'Analytics DB',
      subtitle: 'Read-only SQL',
      category: 'custom_mcp',
      status: 'reconnect_required',
      transport: 'http',
      endpointOrCommand: 'https://mcp.internal.example/analytics',
      credentialRef: 'env:ANALYTICS_MCP_KEY',
      tools: ['analytics-db.run_query'],
    },
    {
      id: 'notion',
      name: 'Notion',
      subtitle: 'Team runbooks',
      category: 'tools',
      status: 'disconnected',
      transport: 'oauth',
      endpointOrCommand: null,
      credentialRef: null,
      tools: ['notion.search_pages'],
    },
  ]

  const bots: BotRecord[] = [
    {
      id: 'support-triage',
      slug: 'support-triage',
      name: 'Support Triage',
      model: DEFAULT_BOT_MODEL,
      avatar: {
        id: 'bot-01',
        primaryColor: '#2563eb',
        secondaryColor: '#93c5fd',
        shape: 'squircle',
      },
      soul: [
        '# Support Triage',
        '',
        'You are Support Triage for Diffagent.',
        '- Search Docs MCP and Linear before answering.',
        '- Cite documentation links and exact CLI flags.',
        '- Ask for human approval before posting to public Slack channels or creating Linear issues.',
      ].join('\n'),
      unreadCount: 0,
      lastReadMessageId: 'msg-st-2',
      connections: [
        {
          connectorId: 'slack',
          enabled: true,
          tools: {
            'slack.read_thread': 'allow',
            'slack.post_message': 'ask',
            'slack.add_reaction': 'allow',
          },
        },
        {
          connectorId: 'linear',
          enabled: true,
          tools: {
            'linear.search_issues': 'allow',
            'linear.create_issue': 'ask',
          },
        },
        {
          connectorId: 'docs-mcp',
          enabled: true,
          tools: {
            'docs-mcp.query_docs': 'allow',
          },
        },
      ],
      createdAt: '2026-12-18T10:00:00.000Z',
      updatedAt: '2026-12-20T09:15:00.000Z',
    },
    {
      id: 'pr-curator',
      slug: 'pr-curator',
      name: 'PR Curator',
      model: 'google/gemini-2.0-flash-001',
      avatar: {
        id: 'bot-02',
        primaryColor: '#7c3aed',
        secondaryColor: '#ddd6fe',
        shape: 'diamond',
      },
      soul: [
        '# PR Curator',
        '',
        'You summarize pull request diffs, highlight behavioral risks, and draft review checklists.',
      ].join('\n'),
      unreadCount: 1,
      lastReadMessageId: 'msg-pc-1',
      connections: [
        {
          connectorId: 'github',
          enabled: true,
          tools: {
            'github.get_pr': 'allow',
            'github.comment_pr': 'ask',
          },
        },
      ],
      createdAt: '2026-12-18T11:30:00.000Z',
      updatedAt: '2026-12-20T08:40:00.000Z',
    },
    {
      id: 'docs-helper',
      slug: 'docs-helper',
      name: 'Docs Helper',
      model: DEFAULT_BOT_MODEL,
      avatar: {
        id: 'bot-03',
        primaryColor: '#059669',
        secondaryColor: '#a7f3d0',
        shape: 'circle',
      },
      soul: [
        '# Docs Helper',
        '',
        'You maintain concise, plain-English technical docs with Mermaid diagrams.',
      ].join('\n'),
      unreadCount: 0,
      lastReadMessageId: 'msg-dh-1',
      connections: [
        {
          connectorId: 'docs-mcp',
          enabled: true,
          tools: {
            'docs-mcp.query_docs': 'allow',
          },
        },
      ],
      createdAt: '2026-12-19T09:00:00.000Z',
      updatedAt: '2026-12-20T08:00:00.000Z',
    },
  ]

  const messagesByBot: Record<string, ChatMessageRecord[]> = {
    'support-triage': [
      {
        id: 'msg-st-1',
        botId: 'support-triage',
        role: 'user',
        author: 'Sam',
        content:
          'A user in #support says `diffagent open` failed on macOS with `not_found`. Check our docs and Linear for known issues, then draft a reply.',
        createdAt: '2026-12-20T09:10:00.000Z',
        durationMs: null,
        usage: null,
        steps: [],
        approval: null,
      },
      {
        id: 'msg-st-2',
        botId: 'support-triage',
        role: 'assistant',
        author: 'Support Triage',
        content:
          'I found the cause in `docs/environment.md` and Linear issue `DIFF-118`. When `diffagent-desktop` is built outside `PATH`, `diffagent open` returns `not_found` unless `DIFFAGENT_DESKTOP_BIN` points to the binary or app bundle.\n\nSuggested reply: ask the user to run `diffagent status --json` and make sure that `DIFFAGENT_DESKTOP_BIN` is set.',
        createdAt: '2026-12-20T09:10:02.000Z',
        durationMs: 1420,
        usage: {
          tokensInput: 1920,
          tokensOutput: 410,
          tokensCached: 510,
          costUsdMicros: 4100,
        },
        steps: [
          {
            id: 'step-st-1',
            kind: 'retriever',
            label: 'docs-mcp.query_docs',
            summary: '3 chunks from docs/environment.md',
            durationMs: 210,
            status: 'completed',
          },
          {
            id: 'step-st-2',
            kind: 'tool',
            label: 'linear.search_issues',
            summary: 'Matched DIFF-118 (desktop binary lookup)',
            durationMs: 340,
            status: 'completed',
          },
          {
            id: 'step-st-3',
            kind: 'generation',
            label: DEFAULT_BOT_MODEL,
            summary: '1,920 in / 410 out / 510 cached',
            durationMs: 820,
            status: 'completed',
          },
        ],
        approval: {
          id: 'appr-st-1',
          connectorId: 'slack',
          connectorLabel: 'Slack',
          toolName: 'slack.post_message',
          argumentsJson: JSON.stringify(
            {
              channel: '#support',
              thread_ts: '1732149.401',
              text: 'Run `diffagent status --json` and check if `DIFFAGENT_DESKTOP_BIN` is set. Tracked in DIFF-118.',
            },
            null,
            2,
          ),
          status: 'pending',
          resolvedAt: null,
        },
      },
    ],
    'pr-curator': [
      {
        id: 'msg-pc-1',
        botId: 'pr-curator',
        role: 'user',
        author: 'Sam',
        content: 'Summarize open changes on the feature-ui stack.',
        createdAt: '2026-12-20T08:30:00.000Z',
        durationMs: null,
        usage: null,
        steps: [],
        approval: null,
      },
      {
        id: 'msg-pc-2',
        botId: 'pr-curator',
        role: 'assistant',
        author: 'PR Curator',
        content:
          'Ready to review the stacked Hono API and SvelteKit console PRs as soon as Phase 1 opens.',
        createdAt: '2026-12-20T08:31:00.000Z',
        durationMs: 910,
        usage: {
          tokensInput: 640,
          tokensOutput: 120,
          tokensCached: 0,
          costUsdMicros: 900,
        },
        steps: [],
        approval: null,
      },
    ],
    'docs-helper': [
      {
        id: 'msg-dh-1',
        botId: 'docs-helper',
        role: 'assistant',
        author: 'Docs Helper',
        content:
          'Docs Helper is ready. Paste a module path or design note to draft a concise architecture page.',
        createdAt: '2026-12-20T08:00:00.000Z',
        durationMs: 320,
        usage: {
          tokensInput: 200,
          tokensOutput: 45,
          tokensCached: 0,
          costUsdMicros: 250,
        },
        steps: [],
        approval: null,
      },
    ],
  }

  const sessionsByBot: Record<string, SessionDetail[]> = {
    'support-triage': [
      {
        id: 'sess_app_401',
        botId: 'support-triage',
        title: 'Desktop chat · Slack thread escalation',
        channel: 'desktop',
        channelContext: 'desktop · Sam',
        participant: 'Sam',
        status: 'active',
        messageCount: 2,
        durationMs: 1420,
        tokensInput: 1920,
        tokensOutput: 410,
        tokensCached: 510,
        costUsdMicros: 4100,
        startedAt: '2026-12-20T09:10:00.000Z',
        updatedAt: '2026-12-20T09:12:00.000Z',
        messages: messagesByBot['support-triage']!,
      },
      {
        id: 'sess_slk_91a2',
        botId: 'support-triage',
        title: 'Slack · #support · OAuth refresh error',
        channel: 'slack',
        channelContext: '#support · thread-482 · @maya',
        participant: '@maya',
        status: 'completed',
        messageCount: 2,
        durationMs: 1610,
        tokensInput: 3120,
        tokensOutput: 980,
        tokensCached: 510,
        costUsdMicros: 7400,
        startedAt: '2026-12-20T08:42:00.000Z',
        updatedAt: '2026-12-20T08:44:00.000Z',
        messages: [
          {
            id: 'msg-slk-1',
            botId: 'support-triage',
            role: 'user',
            author: '@maya',
            content:
              'Why did our Analytics DB MCP connector show Needs re-auth after rotating the token?',
            createdAt: '2026-12-20T08:42:00.000Z',
            durationMs: null,
            usage: null,
            steps: [],
            approval: null,
          },
          {
            id: 'msg-slk-2',
            botId: 'support-triage',
            role: 'assistant',
            author: 'Support Triage',
            content:
              'Streamable HTTP MCP connectors keep a keychain or environment reference. Open Connectors from the left rail, click Reconnect, and reload the bot.',
            createdAt: '2026-12-20T08:42:02.000Z',
            durationMs: 1610,
            usage: {
              tokensInput: 3120,
              tokensOutput: 980,
              tokensCached: 510,
              costUsdMicros: 7400,
            },
            steps: [
              {
                id: 'step-slk-1',
                kind: 'retriever',
                label: 'docs-mcp.query_docs',
                summary: 'Matched MCP token refresh guide',
                durationMs: 190,
                status: 'completed',
              },
            ],
            approval: null,
          },
        ],
      },
      {
        id: 'sess_dsc_44f1',
        botId: 'support-triage',
        title: 'Discord · #help · declarative SOUL.md layout',
        channel: 'discord',
        channelContext: '#help · dev_kieran',
        participant: 'dev_kieran',
        status: 'completed',
        messageCount: 2,
        durationMs: 1120,
        tokensInput: 1480,
        tokensOutput: 390,
        tokensCached: 200,
        costUsdMicros: 2800,
        startedAt: '2026-12-20T07:50:00.000Z',
        updatedAt: '2026-12-20T07:51:00.000Z',
        messages: [
          {
            id: 'msg-dsc-1',
            botId: 'support-triage',
            role: 'user',
            author: 'dev_kieran',
            content: 'Where do local agent persona and skills live on disk?',
            createdAt: '2026-12-20T07:50:00.000Z',
            durationMs: null,
            usage: null,
            steps: [],
            approval: null,
          },
          {
            id: 'msg-dsc-2',
            botId: 'support-triage',
            role: 'assistant',
            author: 'Support Triage',
            content:
              'Each local agent stores `SOUL.md` and `skills/{skillName}/SKILL.md` under `~/.diffagent/agents/{botName}/` (or `$DIFFAGENT_HOME/agents/{botName}/`).',
            createdAt: '2026-12-20T07:50:01.000Z',
            durationMs: 1120,
            usage: {
              tokensInput: 1480,
              tokensOutput: 390,
              tokensCached: 200,
              costUsdMicros: 2800,
            },
            steps: [],
            approval: null,
          },
        ],
      },
      {
        id: 'sess_web_12e9',
        botId: 'support-triage',
        title: 'Web widget · docs.diffagent.dev · rate limit',
        channel: 'web',
        channelContext: 'docs.diffagent.dev · anon_83f',
        participant: 'anon_83f',
        status: 'error',
        messageCount: 1,
        durationMs: 4820,
        tokensInput: 2100,
        tokensOutput: 110,
        tokensCached: 0,
        costUsdMicros: 5100,
        startedAt: '2026-12-20T06:15:00.000Z',
        updatedAt: '2026-12-20T06:15:05.000Z',
        messages: [
          {
            id: 'msg-web-1',
            botId: 'support-triage',
            role: 'user',
            author: 'anon_83f',
            content: 'Run full benchmark index scan across all repositories.',
            createdAt: '2026-12-20T06:15:00.000Z',
            durationMs: 4820,
            usage: {
              tokensInput: 2100,
              tokensOutput: 110,
              tokensCached: 0,
              costUsdMicros: 5100,
            },
            steps: [],
            approval: null,
          },
        ],
      },
    ],
    'pr-curator': [],
    'docs-helper': [],
  }

  const runs: AgentRunSummary[] = [
    {
      id: 'run-1',
      botId: 'support-triage',
      sessionId: 'sess_app_401',
      channel: 'desktop',
      model: DEFAULT_BOT_MODEL,
      status: 'succeeded',
      durationMs: 1420,
      tokensInput: 1920,
      tokensOutput: 410,
      tokensCached: 510,
      costUsdMicros: 4100,
      startedAt: '2026-12-20T09:10:00.000Z',
    },
    {
      id: 'run-2',
      botId: 'support-triage',
      sessionId: 'sess_slk_91a2',
      channel: 'slack',
      model: DEFAULT_BOT_MODEL,
      status: 'succeeded',
      durationMs: 1610,
      tokensInput: 3120,
      tokensOutput: 980,
      tokensCached: 510,
      costUsdMicros: 7400,
      startedAt: '2026-12-19T15:42:00.000Z',
    },
    {
      id: 'run-3',
      botId: 'support-triage',
      sessionId: 'sess_dsc_44f1',
      channel: 'discord',
      model: 'google/gemini-2.0-flash-001',
      status: 'succeeded',
      durationMs: 1120,
      tokensInput: 1480,
      tokensOutput: 390,
      tokensCached: 200,
      costUsdMicros: 2800,
      startedAt: '2026-12-18T11:50:00.000Z',
    },
    {
      id: 'run-4',
      botId: 'support-triage',
      sessionId: 'sess_web_12e9',
      channel: 'web',
      model: DEFAULT_BOT_MODEL,
      status: 'failed',
      durationMs: 4820,
      tokensInput: 2100,
      tokensOutput: 110,
      tokensCached: 0,
      costUsdMicros: 5100,
      startedAt: '2026-12-17T06:15:00.000Z',
    },
    {
      id: 'run-5',
      botId: 'pr-curator',
      sessionId: 'sess_pc_1',
      channel: 'desktop',
      model: 'google/gemini-2.0-flash-001',
      status: 'succeeded',
      durationMs: 910,
      tokensInput: 640,
      tokensOutput: 120,
      tokensCached: 0,
      costUsdMicros: 900,
      startedAt: '2026-12-20T08:30:00.000Z',
    },
  ]

  const topToolsByBot: Record<string, TopToolMetric[]> = {
    'support-triage': [
      { tool: 'docs-mcp.query_docs', calls: 912, p50DurationMs: 198, errorRate: 0.002 },
      { tool: 'linear.search_issues', calls: 418, p50DurationMs: 360, errorRate: 0.024 },
      { tool: 'slack.read_thread', calls: 380, p50DurationMs: 175, errorRate: 0 },
      { tool: 'slack.post_message', calls: 129, p50DurationMs: 240, errorRate: 0.008 },
    ],
    'pr-curator': [
      { tool: 'github.get_pr', calls: 204, p50DurationMs: 290, errorRate: 0.01 },
      { tool: 'github.comment_pr', calls: 48, p50DurationMs: 310, errorRate: 0 },
    ],
    'docs-helper': [{ tool: 'docs-mcp.query_docs', calls: 142, p50DurationMs: 160, errorRate: 0 }],
  }

  return {
    bots,
    messagesByBot,
    sessionsByBot,
    runs,
    topToolsByBot,
    connectors,
    userSettings: {
      displayName: 'Sam',
      handle: 'sam',
      defaultModel: DEFAULT_BOT_MODEL,
      defaultWritePolicy: 'ask',
      openRouterKeyConfigured,
      apiBaseUrl,
      homeDir,
    },
  }
}

/**
 * Create an empty first-run fixture state with zero configured bots.
 *
 * @param options - Optional runtime metadata injected from the local API host.
 * @returns Empty bot state retaining default connector catalog and user preferences.
 */
export function createEmptyFixtureState(options?: {
  homeDir?: string
  apiBaseUrl?: string
  openRouterKeyConfigured?: boolean
}): MockDbSeedState {
  const seeded = createSeededFixtureState(options)
  return {
    ...seeded,
    bots: [],
    messagesByBot: {},
    sessionsByBot: {},
    runs: [],
    topToolsByBot: {},
  }
}
