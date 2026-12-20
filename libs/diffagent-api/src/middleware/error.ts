import { DiffagentBotError } from 'diffagent-bot'
import type { Context, ErrorHandler } from 'hono'
import { annotateWideEvent } from 'tsutils/server/logging'
import type { ApiEnv } from '../env.js'
import { ApiHttpError } from '../error.js'
import type { VersionService } from '../services/version.js'

// Helpers ---------------------------------------------------------------------
function formatValidationMessage(error: unknown): string {
  if (Array.isArray(error) && error.length > 0) {
    const first = error[0] as { path?: unknown[]; message?: string }
    const path = Array.isArray(first.path) ? first.path.join('.') : ''
    return path
      ? `${path}: ${first.message ?? 'Invalid input'}`
      : (first.message ?? 'Invalid input')
  }
  if (error instanceof Error) return error.message
  return 'Invalid request payload'
}

// API -------------------------------------------------------------------------
/**
 * Uniform Zod validation failure callback for `hono-openapi`'s `validator`.
 *
 * Annotates `error_code` on the active wide event and returns a `400` error envelope.
 *
 * @param result - Validation outcome supplied by `hono-openapi`.
 * @param c - Active Hono context.
 * @returns JSON `400` response when invalid, or `undefined` to continue routing.
 */
export function handleValidationFailure(
  result: { success: boolean; error?: unknown },
  c: Context<ApiEnv>,
): Response | undefined {
  if (result.success) return undefined
  const message = formatValidationMessage(result.error)
  annotateWideEvent({ status: 400, error_code: 'invalid_input', error_message: message })
  return c.json(
    {
      error: {
        code: 'invalid_input',
        message,
      },
    },
    400,
  )
}

/**
 * Create the Hono `onError` handler mapping `ApiHttpError` and unexpected errors to JSON envelopes.
 *
 * @param versionService - Service used to preserve version headers on error responses.
 * @returns Hono error handler annotating `error_code` on the active wide event.
 */
export function createErrorHandler(versionService: VersionService): ErrorHandler<ApiEnv> {
  return (error, c) => {
    c.header(versionService.getHeaderName(), versionService.getVersion())

    if (error instanceof ApiHttpError) {
      annotateWideEvent({
        status: error.status,
        error_code: error.code,
        error_message: error.message,
      })
      return c.json(
        {
          error: {
            code: error.code,
            message: error.message,
          },
        },
        error.status,
      )
    }

    if (error instanceof DiffagentBotError) {
      annotateWideEvent({
        status: 400,
        error_code: 'invalid_input',
        error_message: error.message,
      })
      return c.json(
        {
          error: {
            code: 'invalid_input',
            message: error.message,
          },
        },
        400,
      )
    }

    const message = error instanceof Error ? error.message : 'Unexpected server error'
    annotateWideEvent({
      status: 500,
      error_code: 'internal_error',
      error_message: message,
    })
    return c.json(
      {
        error: {
          code: 'internal_error',
          message,
        },
      },
      500,
    )
  }
}
