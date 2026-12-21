// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { verifySupabaseAccessToken } from './auth.js'

describe('Supabase access-token verification', () => {
  it('accepts a valid current access token', async () => {
    const user = { id: 'user-1' }
    const authClient = { auth: { getUser: vi.fn().mockResolvedValue({ data: { user }, error: null }) } }
    await expect(verifySupabaseAccessToken(authClient, 'valid-access-token')).resolves.toEqual({ valid: true, user })
    expect(authClient.auth.getUser).toHaveBeenCalledWith('valid-access-token')
  })

  it('rejects a missing bearer token without contacting Supabase', async () => {
    const authClient = { auth: { getUser: vi.fn() } }
    await expect(verifySupabaseAccessToken(authClient, undefined)).resolves.toMatchObject({
      valid: false,
      status: 401,
      code: 'AUTH_TOKEN_MISSING',
    })
    expect(authClient.auth.getUser).not.toHaveBeenCalled()
  })

  it('rejects an expired token but does not misreport a Supabase outage as expiry', async () => {
    const expiredClient = { auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null }, error: Object.assign(new Error('JWT expired'), { status: 401 }) }) } }
    await expect(verifySupabaseAccessToken(expiredClient, 'expired-access-token')).resolves.toMatchObject({
      valid: false,
      status: 401,
      code: 'AUTH_TOKEN_INVALID',
    })

    const unavailableClient = { auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null }, error: Object.assign(new Error('Auth service unavailable'), { status: 503 }) }) } }
    await expect(verifySupabaseAccessToken(unavailableClient, 'valid-access-token')).resolves.toMatchObject({
      valid: false,
      status: 503,
      code: 'SUPABASE_AUTH_UNAVAILABLE',
    })
  })
})
