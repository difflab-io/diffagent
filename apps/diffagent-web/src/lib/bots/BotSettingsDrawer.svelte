<script lang="ts">
  import {
    Button,
    Field,
    FieldLabel,
    Input,
    Notice,
    Select,
    SelectContent,
    SelectIndicator,
    SelectItem,
    SelectItemIndicator,
    SelectItemText,
    SelectTrigger,
    SelectValue,
    Switch,
    SwitchControl,
    SwitchThumb,
    Textarea,
  } from '@cloudvoyant/helical-svelte'
  import {
    listAvatars,
    PRIMARY_COLOR_SWATCHES,
    renderAvatarSvg,
    SECONDARY_COLOR_SWATCHES,
  } from 'diffagent-avatar'
  import type { BotConnectionPolicy, BotRecord, BotSkillRecord } from 'diffagent-db'
  import { AvatarPicker, type AvatarPickerOption } from 'diffagent-ui'
  import Check from 'lucide-svelte/icons/check'
  import ChevronDown from 'lucide-svelte/icons/chevron-down'
  import FileCode from 'lucide-svelte/icons/file-code'
  import Plus from 'lucide-svelte/icons/plus'
  import Trash2 from 'lucide-svelte/icons/trash-2'
  import { apiClient, type ApiClient } from '../clients/apiClient'
  import RightSidebar, { type RightSidebarTab } from '../shell/RightSidebar.svelte'

  // Constants -----------------------------------------------------------------
  const AVATAR_CATALOG = listAvatars()

  const SETTINGS_TABS: readonly RightSidebarTab[] = [
    { id: 'general', label: 'General' },
    { id: 'connections', label: 'Connections' },
  ]

  const MODEL_OPTIONS: readonly { value: string; label: string }[] = [
    { value: 'deepseek/deepseek-chat-v3-0324', label: 'DeepSeek V3 0324 (OpenRouter)' },
    { value: 'google/gemini-2.0-flash-001', label: 'Gemini 2.0 Flash (OpenRouter)' },
    { value: 'openai/gpt-4o-mini', label: 'GPT-4o Mini (OpenRouter)' },
    { value: 'anthropic/claude-3.5-haiku', label: 'Claude 3.5 Haiku (OpenRouter)' },
    { value: 'meta-llama/llama-3.3-70b-instruct', label: 'Llama 3.3 70B Instruct (OpenRouter)' },
  ]

  // Props ---------------------------------------------------------------------
  interface BotSettingsDrawerProps {
    open: boolean
    bot: BotRecord
    api?: ApiClient
    onClose: () => void
    onBotUpdated: (updated: BotRecord) => void
  }
  let { open, bot, api = apiClient, onClose, onBotUpdated }: BotSettingsDrawerProps = $props()

  // State ---------------------------------------------------------------------
  let activeTab = $state<'general' | 'connections'>('general')
  let name = $state('')
  let model = $state('')
  let soul = $state('')
  let avatarId = $state('bot-01')
  let primaryColor = $state('#2563eb')
  let secondaryColor = $state('#93c5fd')
  let agentDir = $state<string | null>(null)
  let skills = $state<BotSkillRecord[]>([])
  let skillsLoading = $state(false)

  let newSkillOpen = $state(false)
  let editingSkillName = $state<string | null>(null)
  let skillNameDraft = $state('')
  let skillContentDraft = $state('')
  let skillBusy = $state(false)

  let generalSaving = $state(false)
  let generalSaved = $state(false)
  let connectionsSaving = $state(false)
  let connectionsSaved = $state(false)
  let errorText = $state<string | null>(null)

  let loadSequence = 0
  const currentBotId = $derived(bot.id)
  const drawerOpen = $derived(open)

  const avatarPreviewSvg = $derived(
    renderAvatarSvg({ id: avatarId, primaryColor, secondaryColor }, 52),
  )

  const avatarOptions = $derived<AvatarPickerOption[]>(
    AVATAR_CATALOG.map((item) => ({
      id: item.id,
      name: item.name,
      svg: renderAvatarSvg(
        {
          id: item.id,
          primaryColor: item.id === avatarId ? primaryColor : item.defaultPrimary,
          secondaryColor: item.id === avatarId ? secondaryColor : item.defaultSecondary,
        },
        24,
      ),
    })),
  )

  const modelSelectItems = $derived(
    MODEL_OPTIONS.some((option) => option.value === model) || !model
      ? [...MODEL_OPTIONS]
      : [...MODEL_OPTIONS, { value: model, label: model }],
  )

  // Lifecycle -----------------------------------------------------------------
  $effect(() => {
    if (!drawerOpen) return
    const botId = currentBotId
    void hydrateDrawer(botId)
  })

  // Methods -------------------------------------------------------------------
  async function hydrateDrawer(botId: string): Promise<void> {
    const seq = ++loadSequence
    skillsLoading = true
    errorText = null
    generalSaved = false
    connectionsSaved = false
    newSkillOpen = false
    editingSkillName = null

    try {
      const [detail, fetchedSkills] = await Promise.all([api.getBot(botId), api.listSkills(botId)])
      if (seq !== loadSequence) return
      name = detail.bot.name
      model = detail.bot.model
      soul = detail.bot.soul
      avatarId = detail.bot.avatar.id
      primaryColor = detail.bot.avatar.primaryColor
      secondaryColor = detail.bot.avatar.secondaryColor
      agentDir = detail.agentDir ?? null
      skills = fetchedSkills
    } catch (err) {
      if (seq !== loadSequence) return
      errorText = err instanceof Error ? err.message : String(err)
    } finally {
      if (seq === loadSequence) {
        skillsLoading = false
      }
    }
  }

  async function saveGeneral(event: SubmitEvent): Promise<void> {
    event.preventDefault()
    if (generalSaving) return
    const trimmedName = name.trim()
    if (!trimmedName) {
      errorText = 'Bot name is required.'
      return
    }
    generalSaving = true
    generalSaved = false
    errorText = null
    try {
      const result = await api.updateBot(bot.id, {
        name: trimmedName,
        model: model.trim(),
        soul,
        avatar: {
          id: avatarId,
          primaryColor,
          secondaryColor,
          shape: bot.avatar.shape,
        },
      })
      if (result.agentDir) agentDir = result.agentDir
      onBotUpdated(result.bot)
      generalSaved = true
    } catch (err) {
      errorText = err instanceof Error ? err.message : String(err)
    } finally {
      generalSaving = false
    }
  }

  function startNewSkill(): void {
    editingSkillName = null
    skillNameDraft = ''
    skillContentDraft = '# Skill\n\nDescribe when the bot should use this skill.\n'
    newSkillOpen = true
    errorText = null
  }

  function startEditSkill(skill: BotSkillRecord): void {
    editingSkillName = skill.name
    skillNameDraft = skill.name
    skillContentDraft = skill.content
    newSkillOpen = true
    errorText = null
  }

  function cancelSkillForm(): void {
    newSkillOpen = false
    editingSkillName = null
    skillNameDraft = ''
    skillContentDraft = ''
  }

  async function saveSkill(): Promise<void> {
    const slug = skillNameDraft
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '')
    if (!slug || !skillContentDraft.trim()) {
      errorText = 'Skill slug and markdown content are required.'
      return
    }
    skillBusy = true
    errorText = null
    try {
      const written = await api.putSkill(bot.id, slug, skillContentDraft)
      const exists = skills.some((item) => item.name === written.name)
      skills = exists
        ? skills.map((item) => (item.name === written.name ? written : item))
        : [...skills, written].sort((a, b) => a.name.localeCompare(b.name))
      cancelSkillForm()
    } catch (err) {
      errorText = err instanceof Error ? err.message : String(err)
    } finally {
      skillBusy = false
    }
  }

  async function removeSkill(skillName: string): Promise<void> {
    skillBusy = true
    errorText = null
    try {
      await api.deleteSkill(bot.id, skillName)
      skills = skills.filter((item) => item.name !== skillName)
      if (editingSkillName === skillName) {
        cancelSkillForm()
      }
    } catch (err) {
      errorText = err instanceof Error ? err.message : String(err)
    } finally {
      skillBusy = false
    }
  }

  async function persistConnections(nextConnections: BotConnectionPolicy[]): Promise<void> {
    connectionsSaving = true
    connectionsSaved = false
    errorText = null
    try {
      const result = await api.updateBotConnections(bot.id, nextConnections)
      onBotUpdated(result.bot)
      connectionsSaved = true
    } catch (err) {
      errorText = err instanceof Error ? err.message : String(err)
    } finally {
      connectionsSaving = false
    }
  }

  function setConnectorEnabled(connectorId: string, enabled: boolean): void {
    const next = bot.connections.map((conn) =>
      conn.connectorId === connectorId ? { ...conn, enabled } : conn,
    )
    void persistConnections(next)
  }
</script>

<RightSidebar
  {open}
  title="{bot.name} settings"
  subtitle={agentDir ?? `agents/${bot.slug}`}
  tabs={SETTINGS_TABS}
  {activeTab}
  onTabChange={(tabId) => {
    if (tabId === 'general' || tabId === 'connections') {
      activeTab = tabId
    }
  }}
  {onClose}
>
  {#if errorText}
    <div class="mb-3" data-testid="settings-error">
      <Notice variant="error">{errorText}</Notice>
    </div>
  {/if}

  {#if activeTab === 'general'}
    <form class="flex flex-col gap-4" onsubmit={saveGeneral} data-testid="settings-general-panel">
      <Field>
        <FieldLabel class="text-xs font-medium text-muted-foreground">Bot name</FieldLabel>
        <Input
          size="sm"
          data-testid="settings-bot-name"
          value={name}
          oninput={(event) => {
            name = (event.currentTarget as HTMLInputElement).value
            generalSaved = false
          }}
          placeholder="Support Triage"
        />
      </Field>

      <Field>
        <FieldLabel class="text-xs font-medium text-muted-foreground">OpenRouter model</FieldLabel>
        <Select
          items={modelSelectItems}
          value={model ? [model] : []}
          size="sm"
          onValueChange={({ value: next }) => {
            const picked = next[0]
            if (picked) {
              model = picked
              generalSaved = false
            }
          }}
        >
          <SelectTrigger
            aria-label="OpenRouter model"
            data-testid="settings-bot-model"
            data-model-value={model}
            class="h-8 w-full justify-between font-mono text-xs"
          >
            <SelectValue placeholder="Select model" />
            <SelectIndicator>
              <ChevronDown size={13} class="text-muted-foreground" />
            </SelectIndicator>
          </SelectTrigger>
          <SelectContent class="z-50">
            {#each modelSelectItems as item (item.value)}
              <SelectItem {item} data-testid="settings-model-option-{item.value}">
                <SelectItemText class="font-mono text-xs">{item.label}</SelectItemText>
                <SelectItemIndicator>
                  <Check size={12} />
                </SelectItemIndicator>
              </SelectItem>
            {/each}
          </SelectContent>
        </Select>
      </Field>

      <div class="flex flex-col gap-1.5" data-testid="settings-appearance-section">
        <span class="text-xs font-medium text-muted-foreground">Appearance</span>
        <AvatarPicker
          avatars={avatarOptions}
          selectedId={avatarId}
          previewSvg={avatarPreviewSvg}
          {primaryColor}
          {secondaryColor}
          primarySwatches={PRIMARY_COLOR_SWATCHES}
          secondarySwatches={SECONDARY_COLOR_SWATCHES}
          onSelectAvatar={(nextId) => {
            avatarId = nextId
            generalSaved = false
          }}
          onPrimaryColorChange={(hex) => {
            primaryColor = hex
            generalSaved = false
          }}
          onSecondaryColorChange={(hex) => {
            secondaryColor = hex
            generalSaved = false
          }}
        />
      </div>

      <Field>
        <div class="flex items-center justify-between gap-2">
          <FieldLabel class="text-xs font-medium text-muted-foreground">SOUL.md</FieldLabel>
          <span
            class="truncate font-mono text-[10px] text-muted-foreground"
            data-testid="settings-agent-dir"
            title={agentDir ?? ''}
          >
            agents/{bot.slug}/SOUL.md
          </span>
        </div>
        <Textarea
          rows={6}
          data-testid="settings-soul-editor"
          class="font-mono text-xs leading-relaxed"
          value={soul}
          oninput={(event) => {
            soul = event.currentTarget.value
            generalSaved = false
          }}
        />
      </Field>

      <div class="flex items-center justify-between gap-2">
        {#if generalSaved}
          <span
            class="inline-flex items-center gap-1.5 text-xs text-muted-foreground"
            data-testid="settings-general-saved"
          >
            <span class="inline-block size-1.5 rounded-full bg-emerald-500"></span>
            <span>Saved to SOUL.md</span>
          </span>
        {:else}
          <span class="text-[11px] text-muted-foreground">Writes to local SOUL.md</span>
        {/if}

        <Button
          type="submit"
          variant="solid"
          size="sm"
          disabled={generalSaving}
          data-testid="settings-save-general"
        >
          {generalSaving ? 'Saving…' : 'Save changes'}
        </Button>
      </div>

      <section class="border-t border-border/60 pt-4" data-testid="settings-skills-section">
        <div class="flex items-center justify-between gap-2">
          <div>
            <h3 class="text-xs font-medium text-foreground">Skills</h3>
            <p class="font-mono text-[10px] text-muted-foreground">
              agents/{bot.slug}/skills/&#123;name&#125;/SKILL.md
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            color="secondary"
            size="sm"
            class="h-7 gap-1 border-border px-2 text-xs text-foreground"
            data-testid="skill-add-button"
            onclick={startNewSkill}
          >
            <Plus size={12} />
            <span>Add skill</span>
          </Button>
        </div>

        {#if newSkillOpen}
          <div
            class="mt-3 flex flex-col gap-2.5 rounded-xl bg-muted/40 p-3"
            data-testid="skill-editor-form"
          >
            <Field>
              <FieldLabel class="text-xs font-medium text-muted-foreground">Skill slug</FieldLabel>
              <Input
                size="sm"
                data-testid="skill-name-input"
                value={skillNameDraft}
                disabled={editingSkillName !== null}
                placeholder="triage-checklist"
                oninput={(event) => {
                  skillNameDraft = (event.currentTarget as HTMLInputElement).value
                }}
              />
            </Field>
            <Field>
              <FieldLabel class="text-xs font-medium text-muted-foreground">
                SKILL.md content
              </FieldLabel>
              <Textarea
                rows={4}
                data-testid="skill-content-input"
                class="font-mono text-xs"
                value={skillContentDraft}
                oninput={(event) => {
                  skillContentDraft = event.currentTarget.value
                }}
              />
            </Field>
            <div class="flex items-center justify-end gap-1.5">
              <Button
                type="button"
                variant="outline"
                color="secondary"
                size="sm"
                onclick={cancelSkillForm}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="solid"
                size="sm"
                disabled={skillBusy}
                data-testid="skill-save-button"
                onclick={() => void saveSkill()}
              >
                {skillBusy ? 'Writing…' : 'Save skill'}
              </Button>
            </div>
          </div>
        {/if}

        <div class="mt-3 flex flex-col gap-1.5">
          {#if skillsLoading}
            <p class="text-xs text-muted-foreground">Loading skills…</p>
          {:else if skills.length === 0}
            <p class="rounded-lg bg-muted/30 p-3 text-xs text-muted-foreground">
              No skills installed yet. Add a skill to create a local <code>SKILL.md</code> file.
            </p>
          {:else}
            {#each skills as skill (skill.name)}
              <div
                class="flex items-center justify-between gap-2 rounded-lg border border-border/60 bg-background px-3 py-2"
                data-testid="skill-item-{skill.name}"
              >
                <div class="flex min-w-0 items-center gap-2">
                  <FileCode size={13} class="shrink-0 text-muted-foreground" />
                  <div class="min-w-0">
                    <p class="truncate font-mono text-xs font-medium text-foreground">
                      {skill.name}
                    </p>
                    <p class="truncate font-mono text-[10px] text-muted-foreground">
                      skills/{skill.name}/SKILL.md
                    </p>
                  </div>
                </div>
                <div class="flex shrink-0 items-center gap-1">
                  <Button
                    type="button"
                    variant="text"
                    color="secondary"
                    size="sm"
                    class="h-6 px-2 text-[11px]"
                    data-testid="skill-edit-{skill.name}"
                    onclick={() => startEditSkill(skill)}
                  >
                    Edit
                  </Button>
                  <Button
                    type="button"
                    variant="text"
                    color="secondary"
                    size="sm"
                    class="size-6 p-0 text-muted-foreground hover:text-destructive"
                    aria-label="Delete skill {skill.name}"
                    data-testid="skill-delete-{skill.name}"
                    disabled={skillBusy}
                    onclick={() => void removeSkill(skill.name)}
                  >
                    <Trash2 size={12} />
                  </Button>
                </div>
              </div>
            {/each}
          {/if}
        </div>
      </section>
    </form>
  {:else}
    <div class="flex flex-col gap-3" data-testid="settings-connections-panel">
      <div class="flex items-center justify-between gap-2">
        <p class="text-xs text-muted-foreground">
          Choose which workspace connectors {bot.name} can access.
        </p>
        {#if connectionsSaved}
          <span
            class="inline-flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground"
            data-testid="settings-connections-saved"
          >
            <span class="inline-block size-1.5 rounded-full bg-emerald-500"></span>
            <span>Saved</span>
          </span>
        {/if}
      </div>

      {#if bot.connections.length === 0}
        <p class="rounded-lg bg-muted/30 p-3 text-xs text-muted-foreground">
          No workspace connectors are attached to this bot yet.
        </p>
      {:else}
        <div class="divide-y divide-border/60 rounded-xl border border-border/70 bg-background">
          {#each bot.connections as conn (conn.connectorId)}
            <div
              class="flex items-center justify-between gap-3 px-3.5 py-3"
              data-testid="connection-card-{conn.connectorId}"
            >
              <div class="min-w-0">
                <h3 class="truncate text-xs font-medium capitalize text-foreground">
                  {conn.connectorId.replace(/-/g, ' ')}
                </h3>
                <p class="mt-0.5 text-[11px] text-muted-foreground">
                  {conn.enabled ? 'Connected to this bot' : 'Disabled'}
                </p>
              </div>
              <Switch
                size="sm"
                checked={conn.enabled}
                disabled={connectionsSaving}
                aria-label="Toggle {conn.connectorId}"
                data-testid="connection-toggle-{conn.connectorId}"
                onCheckedChange={({ checked }) => setConnectorEnabled(conn.connectorId, checked)}
              >
                <SwitchControl class="h-5 w-9 data-[state=checked]:bg-foreground">
                  <SwitchThumb class="size-3.5 data-[state=checked]:translate-x-4" />
                </SwitchControl>
              </Switch>
            </div>
          {/each}
        </div>
      {/if}
    </div>
  {/if}
</RightSidebar>
