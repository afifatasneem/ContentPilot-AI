import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { getCurrentAccessToken } from './backend'

function createAuthClient(session: unknown, refreshedSession?: unknown) {
  const getSession = vi.fn().mockResolvedValue({ data: { session }, error: null })
  const refreshSession = vi.fn().mockResolvedValue({
    data: { session: refreshedSession ?? null },
    error: refreshedSession ? null : new Error('Refresh failed'),
  })
  return {
    client: { auth: { getSession, refreshSession } } as unknown as SupabaseClient,
    getSession,
    refreshSession,
  }
}

describe('current Supabase access token', () => {
  it('uses the current access token from the persisted session', async () => {
    const { client, refreshSession } = createAuthClient({
      access_token: 'current-token',
      expires_at: Math.floor(Date.now() / 1000) + 3600,
    })
    await expect(getCurrentAccessToken(client)).resolves.toBe('current-token')
    expect(refreshSession).not.toHaveBeenCalled()
  })

  it('refreshes an expired session before returning an access token', async () => {
    const { client, refreshSession } = createAuthClient(
      { access_token: 'expired-token', expires_at: Math.floor(Date.now() / 1000) - 60 },
      { access_token: 'refreshed-token', expires_at: Math.floor(Date.now() / 1000) + 3600 },
    )
    await expect(getCurrentAccessToken(client)).resolves.toBe('refreshed-token')
    expect(refreshSession).toHaveBeenCalledOnce()
  })

  it('does not send a request token when no session exists', async () => {
    const { client, refreshSession } = createAuthClient(null)
    await expect(getCurrentAccessToken(client)).rejects.toThrow(/Sign in before generating content/i)
    expect(refreshSession).not.toHaveBeenCalled()
  })
})
