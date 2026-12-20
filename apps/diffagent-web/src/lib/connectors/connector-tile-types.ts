/** Connection status displayed on `ConnectorTile`. */
export type ConnectorTileStatus = 'connected' | 'disconnected' | 'reconnect_required'

/** Props for the app-agnostic square `ConnectorTile` primitive. */
export interface ConnectorTileProps {
  id: string
  name: string
  subtitle: string
  categoryLabel: string
  status: ConnectorTileStatus
  transport?: string | null
  credentialRef?: string | null
  toolCount?: number
  busy?: boolean
  onAction: (action: 'connect' | 'disconnect' | 'reconnect') => void
  class?: string
}
