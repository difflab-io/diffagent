// Constants -------------------------------------------------------------------
/** Current Diffagent HTTP API protocol version advertised on every response. */
export const DIFFAGENT_API_VERSION = '0.1.0'

/** Response header name advertising the active API version. */
export const DIFFAGENT_API_VERSION_HEADER = 'X-Diffagent-Api-Version'

// API -------------------------------------------------------------------------
/** Service providing API version metadata for middleware and OpenAPI docs. */
export class VersionService {
  private readonly version: string

  /**
   * Create a version service advertising `version`.
   *
   * @param version - Semantic version string for the API surface.
   */
  constructor(version: string = DIFFAGENT_API_VERSION) {
    this.version = version
  }

  /** Return the active API semantic version string. */
  getVersion(): string {
    return this.version
  }

  /** Return the version response header name. */
  getHeaderName(): string {
    return DIFFAGENT_API_VERSION_HEADER
  }
}
