import { tick } from 'svelte'
import {
  getDocumentWhichKeyController,
  type CommandNode,
  type CommandStyle,
  type KeybindingPreset,
  type KeymapMode,
  type WhichKeyNode,
} from '@cloudvoyant/helical-ui'
import type { WorkspaceTab } from './view-models'

// Constants -------------------------------------------------------------------
const COMMAND_STYLE_STORAGE_KEY = 'diffagent.commandStyle'

// Types -----------------------------------------------------------------------
/** Shell action hooks injected into `ShellHotkeysPresenter` to decouple dispatch from view state. */
export interface HotkeyShellActions {
  onToggleSettings?: () => void
  onCreateBot?: () => void
  onSelectTab?: (tab: WorkspaceTab) => void
  onOpenConnectors?: () => void
}

// Helpers ---------------------------------------------------------------------
function leaf(
  key: string,
  label: string,
  category: string,
  commandId: string,
  description: string,
  mode?: KeymapMode[],
): WhichKeyNode {
  return { key, label, category, commandId, description, ...(mode ? { mode } : {}) }
}

function loadSavedCommandStyle(): CommandStyle {
  if (typeof localStorage === 'undefined') return 'palette'
  const saved = localStorage.getItem(COMMAND_STYLE_STORAGE_KEY)
  return saved === 'menu' ? 'menu' : 'palette'
}

// API -------------------------------------------------------------------------
/** Reactive presenter owning shell keyboard shortcuts, leader menu, command catalog, and pane focus. */
export class ShellHotkeysPresenter {
  /** Whether the active `CommandPalette` or `CommandMenu` overlay is open. */
  commandOpen = $state(false)

  /** Active command surface style (`palette` for `⌘K` modal, `menu` for `:` prompt). */
  commandStyle = $state<CommandStyle>(loadSavedCommandStyle())

  private readonly actions: HotkeyShellActions

  /**
   * Create a hotkeys presenter bound to optional shell action callbacks.
   *
   * @param actions - Callbacks triggered by leader chords and command palette entries.
   */
  constructor(actions: HotkeyShellActions = {}) {
    this.actions = actions
  }

  /** Root `WhichKey` keymap defining `:`, `Control+e`, and `<leader>` (`Space`) chords. */
  readonly keymap: Record<string, WhichKeyNode> = {
    ':': leaf(
      ':',
      'Open Command',
      'Leader',
      'command.open',
      'Open the active Command Palette or Command Menu',
      ['normal', 'select'],
    ),
    'Control+e': leaf(
      'Control+e',
      'Toggle Bot Settings',
      'Navigation',
      'shell.toggleSettings',
      'Toggle the right-hand bot settings sidebar',
      ['normal', 'select'],
    ),
    Space: {
      key: 'Space',
      label: '+leader',
      group: 'Leader',
      category: 'Leader',
      mode: ['normal', 'select'],
      expand: () => {
        const viewKey = this.controller?.getState().preset === 'kakoune' ? 'v' : 'z'
        return {
          ':': leaf(
            ':',
            'Open Command',
            'Leader',
            'command.open',
            'Open the active Command Palette or Command Menu (<leader>:)',
          ),
          '?': leaf(
            '?',
            'Keybind Help',
            'Leader',
            'whichKey.openExplorer',
            'Open searchable keybinding exploration menu (<leader>?)',
          ),
          n: leaf('n', 'New Bot', 'Bots', 'bot.create', 'Open the Create bot modal'),
          s: leaf(
            's',
            'Bot Settings',
            'Navigation',
            'shell.toggleSettings',
            'Toggle the right-hand bot settings drawer',
          ),
          c: leaf(
            'c',
            'Connectors',
            'Navigation',
            'shell.openConnectors',
            'Open the square-tile Connectors hub',
          ),
          '1': leaf('1', 'Chat Tab', 'Navigation', 'tab.chat', 'Switch to the Chat tab'),
          '2': leaf('2', 'Stats Tab', 'Navigation', 'tab.stats', 'Switch to the Stats tab'),
          '3': leaf(
            '3',
            'Sessions Tab',
            'Navigation',
            'tab.sessions',
            'Switch to the Sessions tab',
          ),
          '/': leaf(
            '/',
            'Search',
            'Leader',
            'whichKey.openExplorer',
            'Search commands and keybindings',
          ),
          j: leaf(
            'j',
            'Jump to Element',
            'Navigation',
            'jump.start',
            'Show 2D home-row jump labels over visible controls',
          ),
          w: {
            key: 'w',
            label: '+window',
            group: 'Window / Pane',
            description: 'Spatial pane navigation',
            category: 'Window / Pane',
            proxy: ['Control+w'],
          },
          v: {
            key: 'v',
            label: '+view',
            group: 'View / Scroll',
            description: 'Scroll and align viewport',
            category: 'View',
            proxy: [viewKey],
          },
          t: {
            key: 't',
            label: '+toggles',
            group: 'Toggles',
            category: 'Preferences',
            children: {
              w: leaf(
                'w',
                'Toggle WhichKey Leader Only',
                'Preferences',
                'settings.toggleWhichKeyLeaderOnly',
                'Toggle whether the WhichKey popup opens for all prefixes or only <leader>',
              ),
            },
          },
          k: {
            key: 'k',
            label: '+preset',
            group: 'Keybinding Preset',
            description: 'Switch modal grammar (Helix / Vim / Kakoune)',
            category: 'Leader',
            children: {
              h: leaf(
                'h',
                'Helix Preset',
                'Preset',
                'preset.helix',
                'Switch to Helix selection-first grammar (default)',
              ),
              v: leaf(
                'v',
                'Vim Preset',
                'Preset',
                'preset.vim',
                'Switch to Vim operator-motion grammar',
              ),
              k: leaf(
                'k',
                'Kakoune Preset',
                'Preset',
                'preset.kakoune',
                'Switch to Kakoune object-verb grammar',
              ),
            },
          },
        }
      },
    },
  }

  /** Command handlers invoked by `WhichKeyProvider` when a bound chord fires. */
  readonly commands: Record<string, () => boolean> = {
    'command.open': () => this.openCommand(),
    'bot.create': () => {
      this.actions.onCreateBot?.()
      return true
    },
    'shell.toggleSettings': () => {
      this.actions.onToggleSettings?.()
      return true
    },
    'shell.openConnectors': () => {
      this.actions.onOpenConnectors?.()
      return true
    },
    'tab.chat': () => {
      this.actions.onSelectTab?.('chat')
      return true
    },
    'tab.stats': () => {
      this.actions.onSelectTab?.('stats')
      return true
    },
    'tab.sessions': () => {
      this.actions.onSelectTab?.('sessions')
      return true
    },
    'settings.toggleWhichKeyLeaderOnly': () => {
      const ctrl = this.controller
      if (!ctrl) return false
      ctrl.setLeaderOnly(!ctrl.getState().leaderOnly)
      return true
    },
  }

  /** Opens the active command surface (`CommandPalette` or `CommandMenu`). */
  openCommand(): boolean {
    this.commandOpen = true
    return true
  }

  /** Updates the open state of the active command surface. */
  setCommandOpen(open: boolean): void {
    this.commandOpen = open
  }

  /** Persists and applies the selected command surface style (`palette` or `menu`). */
  setCommandStyle(next: CommandStyle): void {
    this.commandStyle = next
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(COMMAND_STYLE_STORAGE_KEY, next)
    }
  }

  /** Focuses the main content pane. */
  focusMainPane(): void {
    void tick().then(() => {
      this.controller?.focusPane('main')
    })
  }

  /** Shared command catalog consumed by both `CommandPalette` and `CommandMenu`. */
  get commandItems(): CommandNode[] {
    const wkState = this.controller?.getState()
    const currentPreset: KeybindingPreset = wkState?.preset ?? 'helix'
    const currentLeaderOnly = Boolean(wkState?.leaderOnly)

    return [
      {
        value: 'new-bot',
        label: 'Create Bot',
        description: 'Open the Create bot modal and scaffold SOUL.md',
        group: 'Bots',
        command: 'new-bot',
        aliases: ['create-bot', 'bot'],
        shortcut: 'Space n',
        keywords: ['create', 'bot', 'agent', 'new'],
        onSelect: () => {
          this.actions.onCreateBot?.()
        },
      },
      {
        value: 'toggle-settings',
        label: 'Toggle Bot Settings',
        description: 'Open or close the right-hand bot Settings drawer',
        group: 'Navigation',
        command: 'toggle-settings',
        aliases: ['settings', 'drawer'],
        shortcut: 'Space s',
        keywords: ['settings', 'sidebar', 'drawer', 'general', 'connections'],
        onSelect: () => {
          this.actions.onToggleSettings?.()
        },
      },
      {
        value: 'open-connectors',
        label: 'Open Connectors',
        description: 'Open the square-tile Connectors hub',
        group: 'Navigation',
        command: 'connectors',
        aliases: ['apps', 'mcp'],
        shortcut: 'Space c',
        keywords: ['connectors', 'mcp', 'integrations', 'apps'],
        onSelect: () => {
          this.actions.onOpenConnectors?.()
        },
      },
      {
        value: 'tab-chat',
        label: 'Switch to Chat',
        description: 'Open the persistent Chat tab for the active bot',
        group: 'Navigation',
        command: 'chat',
        shortcut: 'Space 1',
        keywords: ['chat', 'messages'],
        onSelect: () => {
          this.actions.onSelectTab?.('chat')
        },
      },
      {
        value: 'tab-stats',
        label: 'Switch to Stats',
        description: 'Open the Stats metrics dashboard for the active bot',
        group: 'Navigation',
        command: 'stats',
        shortcut: 'Space 2',
        keywords: ['stats', 'metrics', 'analytics'],
        onSelect: () => {
          this.actions.onSelectTab?.('stats')
        },
      },
      {
        value: 'tab-sessions',
        label: 'Switch to Sessions',
        description: 'Open the multi-channel Sessions explorer for the active bot',
        group: 'Navigation',
        command: 'sessions',
        shortcut: 'Space 3',
        keywords: ['sessions', 'transcripts', 'history'],
        onSelect: () => {
          this.actions.onSelectTab?.('sessions')
        },
      },
      {
        value: 'jump',
        label: 'Jump to Element',
        description: 'Overlay 2D home-row jump badges across visible controls',
        group: 'Navigation',
        command: 'jump',
        aliases: ['gw'],
        shortcut: 'Space j',
        keywords: ['jump', 'flash', 'hints', 'labels'],
        onSelect: () => {
          this.controller?.startJumpMode()
        },
      },
      {
        value: 'command-style',
        label: 'Change Command Style',
        description: 'Choose between Command Palette (⌘K) and Command Menu (:)',
        group: 'Preferences',
        command: 'command-style',
        aliases: ['cmd', 'command'],
        keywords: ['palette', 'menu', 'colon', 'prompt', 'modal'],
        children: [
          {
            value: 'command-style:palette',
            label: 'Command Palette (⌘K)',
            description: 'Centered fuzzy-searchable command modal',
            command: 'palette',
            active: this.commandStyle === 'palette',
            onSelect: () => {
              this.setCommandStyle('palette')
            },
          },
          {
            value: 'command-style:menu',
            label: 'Command Menu (:)',
            description: 'Bottom Helix/Kakoune-style :command prompt with completions',
            command: 'menu',
            aliases: ['colon'],
            active: this.commandStyle === 'menu',
            onSelect: () => {
              this.setCommandStyle('menu')
            },
          },
        ],
      },
      {
        value: 'which-key-activation',
        label: 'WhichKey Activation',
        description: 'Configure when the WhichKey chord helper popup appears',
        group: 'Preferences',
        command: 'which-key-activation',
        aliases: ['which-key', 'wk', 'leader-only'],
        shortcut: 'Space t w',
        keywords: ['leader', 'popup', 'prefix', 'chords', 'whichkey', 'activation'],
        children: [
          {
            value: 'which-key-activation:all',
            label: 'All Prefixes',
            description: 'Show WhichKey popup for all multi-key prefixes (g, z, Ctrl+w, Space)',
            command: 'all',
            aliases: ['full', 'every'],
            active: !currentLeaderOnly,
            onSelect: () => {
              this.controller?.setLeaderOnly(false)
            },
          },
          {
            value: 'which-key-activation:leader',
            label: 'Leader Only',
            description: 'Show WhichKey popup only when pressing <leader> (Space)',
            command: 'leader',
            aliases: ['space', 'minimal'],
            active: currentLeaderOnly,
            onSelect: () => {
              this.controller?.setLeaderOnly(true)
            },
          },
        ],
      },
      {
        value: 'preset',
        label: 'Change Keybinding Preset',
        description: 'Switch modal editing grammar (Helix, Vim, or Kakoune)',
        group: 'Preferences',
        command: 'preset',
        aliases: ['keybind', 'keymap', 'k'],
        shortcut: 'Space k',
        keywords: ['helix', 'vim', 'kakoune', 'modal', 'grammar'],
        children: [
          {
            value: 'preset:helix',
            label: 'Helix',
            description: 'Selection-first modal grammar (default)',
            command: 'helix',
            aliases: ['hx'],
            active: currentPreset === 'helix',
            onSelect: () => {
              this.controller?.setPreset('helix')
            },
          },
          {
            value: 'preset:vim',
            label: 'Vim',
            description: 'Operator-motion modal grammar',
            command: 'vim',
            active: currentPreset === 'vim',
            onSelect: () => {
              this.controller?.setPreset('vim')
            },
          },
          {
            value: 'preset:kakoune',
            label: 'Kakoune',
            description: 'Object-verb modal grammar',
            command: 'kakoune',
            aliases: ['kak'],
            active: currentPreset === 'kakoune',
            onSelect: () => {
              this.controller?.setPreset('kakoune')
            },
          },
        ],
      },
      {
        value: 'keybindings',
        label: 'Explore Keybindings',
        description: 'Open the searchable keybinding reference dialog',
        group: 'Tools',
        command: 'keybindings',
        aliases: ['bindings', 'keys', 'help'],
        shortcut: 'Space ?',
        keywords: ['shortcuts', 'chords', 'which-key', 'reference'],
        onSelect: () => {
          this.controller?.openExplorer()
        },
      },
    ]
  }

  private get controller() {
    return typeof document !== 'undefined' ? getDocumentWhichKeyController(document) : null
  }
}
