import { describe, expect, it } from 'vitest'
import { formatAnalyticsSaveError, formatSavedContentError, getSupabaseConfigurationError } from './backend'

describe('Supabase public configuration validation', () => {
  it('rejects malformed keys without including the key in the diagnostic', () => {
    const invalidKey = 'not-a-supabase-key'
    const error = getSupabaseConfigurationError('https://projectref.supabase.co', invalidKey)
    expect(error).toMatch(/not a valid legacy anon JWT or publishable key/i)
    expect(error).not.toContain(invalidKey)
  })

  it('detects a legacy anon key whose project reference does not match the URL', () => {
    const payload = btoa(JSON.stringify({ role: 'anon', ref: 'differentproject' })).replace(/=+$/, '')
    const legacyAnonKey = `eyJhbGciOiJIUzI1NiJ9.${payload}.signature`
    expect(getSupabaseConfigurationError('https://projectref.supabase.co', legacyAnonKey))
      .toMatch(/belong to different Supabase projects/i)
  })

  it('accepts a Supabase publishable key without treating it as a placeholder', () => {
    expect(getSupabaseConfigurationError(
      'https://projectref.supabase.co',
      `sb_publishable_${'a'.repeat(32)}`,
    )).toBeNull()
  })

  it('identifies a placeholder key specifically without echoing its value', () => {
    const placeholderKey = 'Replace_with_your_project_key'
    const error = getSupabaseConfigurationError('https://projectref.supabase.co', placeholderKey)
    expect(error).toMatch(/key still looks like a placeholder/i)
    expect(error).not.toContain(placeholderKey)
  })
})

describe('analytics save error diagnostics', () => {
  it('explains that the migration is needed when PostgREST cannot find ai_usage', () => {
    const error = formatAnalyticsSaveError({
      code: 'PGRST205',
      message: "Could not find the table 'public.ai_usage' in the schema cache",
    })
    expect(error).toMatch(/public\.ai_usage is missing/i)
    expect(error).toContain('supabase/migrations/20261221_create_ai_usage.sql')
  })

  it('explains RLS or grants failures without exposing bearer credentials', () => {
    expect(formatAnalyticsSaveError({
      code: '42501',
      message: 'permission denied for table ai_usage',
    })).toMatch(/RLS policy/i)
    expect(formatAnalyticsSaveError({ code: 'XX000', message: 'Failed Bearer sample.token.value' }))
      .not.toContain('sample.token.value')
  })
})

describe('saved content load error diagnostics', () => {
  it('explains that the saved_content migration is needed for a missing table', () => {
    const error = formatSavedContentError({
      code: 'PGRST205',
      message: "Could not find the table 'public.saved_content' in the schema cache",
    })
    expect(error).toMatch(/public\.saved_content is missing/i)
    expect(error).toContain('supabase/migrations/20261221_create_saved_content.sql')
  })

  it('reports RLS denial and redacts bearer credentials from other database errors', () => {
    expect(formatSavedContentError({ code: '42501', message: 'permission denied for table saved_content' }))
      .toMatch(/user-scoped RLS policy/i)
    expect(formatSavedContentError({ code: 'XX000', message: 'Failed Bearer private.token.value' }))
      .not.toContain('private.token.value')
  })
})
