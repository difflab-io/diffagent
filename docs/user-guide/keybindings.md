# Diffagent keybindings and commands

## Overview

Diffagent ships with modal keyboard navigation powered by Helical `WhichKey`, `CommandPalette`, and `CommandMenu`. The default preset uses Helix selection-first grammar, and you can switch to Vim or Kakoune grammar at any time without restarting the app.

## Direct shortcuts

| Shortcut      | Mode             | Action                                                    | Command ID             |
| ------------- | ---------------- | --------------------------------------------------------- | ---------------------- |
| `:`           | Normal, Select   | Open the active Command Palette or Command Menu           | `command.open`         |
| `Mod+k`       | Any              | Toggle Command Palette or Command Menu                    | `command.open`         |
| `Control+e`   | Normal, Select   | Toggle the embedded right bot settings sidebar            | `shell.toggleSettings` |
| `Escape`      | Sidebar / Dialog | Close the active right sidebar, modal dialog, or explorer | —                      |
| `Enter`       | Chat Composer    | Send the current message to the active bot                | —                      |
| `Shift+Enter` | Chat Composer    | Insert a newline inside the floating composer             | —                      |
| `gw`          | Normal           | Start 2D home-row jump labels over visible controls       | `jump.start`           |

## Leader chords (`Space`)

Press `Space` in Normal or Select mode to open the WhichKey leader popup.

| Chord       | Group         | Action                                                         | Command ID                          |
| ----------- | ------------- | -------------------------------------------------------------- | ----------------------------------- |
| `Space :`   | Leader        | Open Command Palette or Command Menu                           | `command.open`                      |
| `Space ?`   | Leader        | Open searchable Keybinding Explorer                            | `whichKey.openExplorer`             |
| `Space /`   | Leader        | Search commands and keybindings                                | `whichKey.openExplorer`             |
| `Space n`   | Bots          | Open the Create bot dialog                                     | `bot.create`                        |
| `Space s`   | Navigation    | Toggle the embedded right bot settings sidebar                 | `shell.toggleSettings`              |
| `Space c`   | Navigation    | Open the Connectors hub                                        | `shell.openConnectors`              |
| `Space 1`   | Navigation    | Switch to the `Chat` tab                                       | `tab.chat`                          |
| `Space 2`   | Navigation    | Switch to the `Stats` tab                                      | `tab.stats`                         |
| `Space 3`   | Navigation    | Switch to the `Sessions` tab                                   | `tab.sessions`                      |
| `Space j`   | Navigation    | Show 2D jump labels over visible controls                      | `jump.start`                        |
| `Space w`   | Window / Pane | Spatial pane navigation (`Control+w` proxy)                    | —                                   |
| `Space v`   | View / Scroll | Scroll and align viewport (`z` in Helix/Vim, `v` in Kakoune)   | —                                   |
| `Space t w` | Toggles       | Toggle WhichKey popup between all prefixes and `<leader>` only | `settings.toggleWhichKeyLeaderOnly` |
| `Space k h` | Preset        | Switch to Helix modal grammar (default)                        | `preset.helix`                      |
| `Space k v` | Preset        | Switch to Vim modal grammar                                    | `preset.vim`                        |
| `Space k k` | Preset        | Switch to Kakoune modal grammar                                | `preset.kakoune`                    |

## Command catalog

Open the Command Palette (`Mod+k`) or Command Menu (`:`) to run any command by name or alias.

| Command                | Aliases                          | Shortcut    | Description                                                          |
| ---------------------- | -------------------------------- | ----------- | -------------------------------------------------------------------- |
| `new-bot`              | `create-bot`, `bot`              | `Space n`   | Open the Create bot dialog and scaffold `SOUL.md`                    |
| `toggle-settings`      | `settings`, `drawer`             | `Space s`   | Toggle the embedded right bot settings sidebar                       |
| `connectors`           | `apps`, `mcp`                    | `Space c`   | Open the Connectors hub                                              |
| `chat`                 | —                                | `Space 1`   | Switch to the active bot's `Chat` tab                                |
| `stats`                | —                                | `Space 2`   | Switch to the active bot's `Stats` tab                               |
| `sessions`             | —                                | `Space 3`   | Switch to the active bot's `Sessions` tab                            |
| `jump`                 | `gw`                             | `Space j`   | Overlay 2D jump labels across visible controls                       |
| `command-style`        | `cmd`, `command`                 | —           | Switch between Command Palette (`palette`) and Command Menu (`menu`) |
| `which-key-activation` | `which-key`, `wk`, `leader-only` | `Space t w` | Show WhichKey on all prefixes (`all`) or leader only (`leader`)      |
| `preset`               | `keybind`, `keymap`, `k`         | `Space k`   | Switch modal grammar (`helix`, `vim`, `kakoune`)                     |
| `keybindings`          | `bindings`, `keys`, `help`       | `Space ?`   | Open the searchable Keybinding Explorer                              |
