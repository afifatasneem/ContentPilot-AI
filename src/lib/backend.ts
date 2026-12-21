import { createClient } from '@supabase/supabase-js'
import type { SupabaseClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY) as string | undefined
const placeholderValue = (value: string) => /^(your[-_ ]|placeholder|replace[-_ ]|<)/i.test(value.trim())

export function getSupabaseConfigurationError(url: string | undefined, key: string | undefined): string | null {
  if (!url?.trim() || !key?.trim()) {
    return 'Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY (or VITE_SUPABASE_ANON_KEY) in .env.'
  }
  if (placeholderValue(url)) {
    return 'VITE_SUPABASE_URL still looks like a placeholder. Replace it with your actual Supabase project URL.'
  }
  let parsedUrl: URL
  try {
    parsedUrl = new URL(url.trim())
  } catch {
    return 'VITE_SUPABASE_URL must be a valid Supabase project URL.'
  }
  if (placeholderValue(parsedUrl.hostname)) {
    return 'VITE_SUPABASE_URL must point to your actual Supabase project.'
  }
  const validProtocol = parsedUrl.protocol === 'https:' ||
    (parsedUrl.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(parsedUrl.hostname))
  if (!validProtocol) return 'VITE_SUPABASE_URL must use HTTPS (HTTP is allowed only for localhost).'

  const trimmedKey = key.trim()
  if (/^sb_publishable_[A-Za-z0-9_-]{20,}$/.test(trimmedKey)) return null
  if (placeholderValue(trimmedKey)) {
    return 'The configured Supabase key still looks like a placeholder. Copy the publishable key from this project’s API settings into VITE_SUPABASE_PUBLISHABLE_KEY.'
  }
  const segments = trimmedKey.split('.')
  if (segments.length !== 3 || !/^eyJ[A-Za-z0-9_-]+$/.test(segments[0]) ||
    !/^[A-Za-z0-9_-]+$/.test(segments[1]) || !/^[A-Za-z0-9_-]+$/.test(segments[2])) {
    return 'VITE_SUPABASE_ANON_KEY is not a valid legacy anon JWT or publishable key. Copy the public anon key from this project Supabase API settings.'
  }
  try {
    const encodedPayload = segments[1].replace(/-/g, '+').replace(/_/g, '/')
    const payload = JSON.parse(atob(encodedPayload.padEnd(Math.ceil(encodedPayload.length / 4) * 4, '='))) as { role?: string; ref?: string }
    const projectRef = parsedUrl.hostname.endsWith('.supabase.co') ? parsedUrl.hostname.split('.')[0] : null
    if (payload.role !== 'anon') {
      return 'VITE_SUPABASE_ANON_KEY must be the public anon key, not a secret or service-role key.'
    }
    if (projectRef && payload.ref !== projectRef) {
      return 'VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY belong to different Supabase projects.'
    }
    return null
  } catch {
    return 'VITE_SUPABASE_ANON_KEY is malformed. Copy the public anon key again from this project’s Supabase API settings.'
  }
}

const supabaseConfigurationError = getSupabaseConfigurationError(supabaseUrl, supabaseAnonKey)
export { supabaseConfigurationError }
const supabaseConfig = !supabaseConfigurationError && supabaseUrl && supabaseAnonKey
  ? { url: supabaseUrl.trim(), anonKey: supabaseAnonKey.trim() }
  : null
export const supabase = supabaseConfig
  ? createClient(supabaseConfig.url, supabaseConfig.anonKey)
  : null

export async function getCurrentAccessToken(client: SupabaseClient | null = supabase, forceRefresh = false): Promise<string> {
  if (!client) throw new Error(supabaseConfigurationError || 'Supabase authentication is not configured.')

  const { data, error } = await client.auth.getSession()
  if (error) throw new Error('Could not read the current Supabase session. Sign in again.')
  if (!data.session) throw new Error('Sign in before generating content.')

  let session = data.session
  const expiresSoon = session.expires_at === undefined || session.expires_at * 1000 <= Date.now() + 30_000
  if (forceRefresh || expiresSoon) {
    const refreshed = await client.auth.refreshSession()
    if (refreshed.error || !refreshed.data.session) {
      throw new Error('Your session expired and could not be refreshed. Sign in again.')
    }
    session = refreshed.data.session
  }

  if (!session.access_token) throw new Error('Your Supabase session has no access token. Sign in again.')
  return session.access_token
}

export type ContentRecord = {
  id: string
  title: string
  type: string
  body: string
  status: 'Draft' | 'Completed'
  favorite: boolean
  date: string
}

export type CampaignRecord = {
  id: string
  title: string
  type: string
  audience: string
  date: string
  description: string
  platform: string
  status: 'Active' | 'Scheduled' | 'Draft'
}
export type UsageRecord = { id: string; tool: string; createdAt: string }

export function formatAnalyticsSaveError(error: unknown): string {
  const code = error && typeof error === 'object' && 'code' in error && typeof error.code === 'string' ? error.code : ''
  const message = error && typeof error === 'object' && 'message' in error && typeof error.message === 'string'
    ? error.message
    : error instanceof Error ? error.message : ''
  if (code === 'PGRST205' || code === '42P01') {
    return 'The analytics table public.ai_usage is missing. Apply supabase/migrations/20261221_create_ai_usage.sql in the Supabase SQL Editor.'
  }
  if (code === '42501' || /row-level security|permission denied/i.test(message)) {
    return 'Supabase denied the analytics insert. Apply the ai_usage grants and user-scoped RLS policy from supabase/migrations/20261221_create_ai_usage.sql.'
  }
  const detail = error && typeof error === 'object' && 'details' in error && typeof error.details === 'string' ? error.details : ''
  const hint = error && typeof error === 'object' && 'hint' in error && typeof error.hint === 'string' ? error.hint : ''
  const diagnostic = [message, detail, hint].filter(Boolean).join(' ')
    .replace(/Bearer\s+[A-Za-z0-9._~-]+/gi, 'Bearer [redacted]')
    .replace(/\bsb_(?:publishable|secret)_[A-Za-z0-9_-]+/g, '[redacted]')
    .replace(/\bAIza[A-Za-z0-9_-]+\b/g, '[redacted]')
  return `Analytics save failed${code ? ` (${code})` : ''}${diagnostic ? `: ${diagnostic}` : '.'}`
}

export function formatSavedContentError(error: unknown): string {
  const code = error && typeof error === 'object' && 'code' in error && typeof error.code === 'string' ? error.code : ''
  const message = error && typeof error === 'object' && 'message' in error && typeof error.message === 'string'
    ? error.message
    : error instanceof Error ? error.message : ''
  if (code === 'PGRST205' || code === '42P01') {
    return 'The saved content table public.saved_content is missing. Apply supabase/migrations/20261221_create_saved_content.sql in the Supabase SQL Editor.'
  }
  if (code === '42501' || /row-level security|permission denied/i.test(message)) {
    return 'Supabase denied access to saved content. Apply the saved_content grants and user-scoped RLS policy from supabase/migrations/20261221_create_saved_content.sql.'
  }
  const detail = error && typeof error === 'object' && 'details' in error && typeof error.details === 'string' ? error.details : ''
  const hint = error && typeof error === 'object' && 'hint' in error && typeof error.hint === 'string' ? error.hint : ''
  const diagnostic = [message, detail, hint].filter(Boolean).join(' ')
    .replace(/Bearer\s+[A-Za-z0-9._~-]+/gi, 'Bearer [redacted]')
    .replace(/\bsb_(?:publishable|secret)_[A-Za-z0-9_-]+/g, '[redacted]')
    .replace(/\bAIza[A-Za-z0-9_-]+\b/g, '[redacted]')
  return `Saved content request failed${code ? ` (${code})` : ''}${diagnostic ? `: ${diagnostic}` : '.'}`
}

function localKey(kind: string, userId?: string | null) {
  return `cp-${kind}-${userId || 'demo'}`
}

function readLocal<T>(key: string, fallback: T): T {
  try {
    const data = localStorage.getItem(key)
    return data ? JSON.parse(data) as T : fallback
  } catch {
    return fallback
  }
}

function contentFromRow(row: Record<string, unknown>): ContentRecord {
  return {
    id: String(row.id),
    title: String(row.title),
    type: String(row.content_type),
    body: String(row.body),
    status: row.status === 'Completed' ? 'Completed' : 'Draft',
    favorite: Boolean(row.favorite),
    date: String(row.created_at).slice(0, 10),
  }
}

function campaignFromRow(row: Record<string, unknown>): CampaignRecord {
  return {
    id: String(row.id),
    title: String(row.title),
    type: String(row.campaign_type),
    audience: String(row.target_audience || ''),
    date: String(row.start_date || ''),
    description: String(row.description || ''),
    platform: String(row.platform || ''),
    status: row.status === 'Active' || row.status === 'Scheduled' ? row.status : 'Draft',
  }
}

export async function listContent(userId?: string | null): Promise<ContentRecord[]> {
  if (!supabase || !userId) {
    const key = localKey('content', userId)
    const legacy = readLocal<Array<ContentRecord & { id: number }>>('cp-content', [])
    const migrated = legacy.map(row => ({ ...row, id: String(row.id) }))
    const content = readLocal<ContentRecord[]>(key, migrated)
    if (content.length && !localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(content))
    return content
  }
  const { data, error } = await supabase.from('saved_content').select('*').eq('user_id', userId).order('created_at', { ascending: false })
  if (error) throw new Error(formatSavedContentError(error))
  return (data || []).map(row => contentFromRow(row as unknown as Record<string, unknown>))
}

export async function createContent(userId: string | null, item: Omit<ContentRecord, 'id'>): Promise<ContentRecord> {
  if (!supabase || !userId) {
    const key = localKey('content', userId)
    const saved = { ...item, id: crypto.randomUUID() }
    localStorage.setItem(key, JSON.stringify([saved, ...readLocal<ContentRecord[]>(key, [])]))
    return saved
  }
  const { data, error } = await supabase.from('saved_content').insert({
    user_id: userId,
    title: item.title,
    content_type: item.type,
    body: item.body,
    status: item.status,
    favorite: item.favorite,
  }).select().single()
  if (error) throw new Error(formatSavedContentError(error))
  return contentFromRow(data as unknown as Record<string, unknown>)
}

export async function updateContent(userId: string | null, item: ContentRecord): Promise<void> {
  if (!supabase || !userId) {
    const key = localKey('content', userId)
    localStorage.setItem(key, JSON.stringify(readLocal<ContentRecord[]>(key, []).map(row => row.id === item.id ? item : row)))
    return
  }
  const { error } = await supabase.from('saved_content').update({
    title: item.title, content_type: item.type, body: item.body, status: item.status, favorite: item.favorite,
  }).eq('id', item.id).eq('user_id', userId)
  if (error) throw new Error(formatSavedContentError(error))
}

export async function removeContent(userId: string | null, id: string): Promise<void> {
  if (!supabase || !userId) {
    const key = localKey('content', userId)
    localStorage.setItem(key, JSON.stringify(readLocal<ContentRecord[]>(key, []).filter(row => row.id !== id)))
    return
  }
  const { error } = await supabase.from('saved_content').delete().eq('id', id).eq('user_id', userId)
  if (error) throw new Error(formatSavedContentError(error))
}

export async function listCampaigns(userId?: string | null): Promise<CampaignRecord[]> {
  if (!supabase || !userId) {
    const key = localKey('campaigns', userId)
    const legacy = readLocal<Array<CampaignRecord & { id: number }>>('cp-campaigns', [])
    const migrated = legacy.map(row => ({ ...row, id: String(row.id), description: row.description || '', platform: row.platform || '' }))
    const campaigns = readLocal<CampaignRecord[]>(key, migrated)
    if (campaigns.length && !localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(campaigns))
    return campaigns
  }
  const { data, error } = await supabase.from('campaigns').select('*').eq('user_id', userId).order('start_date', { ascending: true })
  if (error) throw error
  return (data || []).map(row => campaignFromRow(row as unknown as Record<string, unknown>))
}

export async function saveCampaign(userId: string | null, campaign: CampaignRecord): Promise<CampaignRecord> {
  if (!supabase || !userId) {
    const key = localKey('campaigns', userId)
    const current = readLocal<CampaignRecord[]>(key, [])
    const exists = Boolean(campaign.id && current.some(row => row.id === campaign.id))
    const saved = exists ? campaign : { ...campaign, id: crypto.randomUUID() }
    const next = exists
      ? current.map(row => row.id === saved.id ? saved : row)
      : [saved, ...current]
    localStorage.setItem(key, JSON.stringify(next))
    return saved
  }
  const values = {
    user_id: userId,
    title: campaign.title,
    campaign_type: campaign.type,
    target_audience: campaign.audience,
    start_date: campaign.date || null,
    description: campaign.description,
    platform: campaign.platform,
    status: campaign.status,
  }
  const query = campaign.id.length > 0
    ? supabase.from('campaigns').update(values).eq('id', campaign.id).eq('user_id', userId)
    : supabase.from('campaigns').insert(values)
  const { data, error } = await query.select().single()
  if (error) throw error
  return campaignFromRow(data as unknown as Record<string, unknown>)
}

export async function removeCampaign(userId: string | null, id: string): Promise<void> {
  if (!supabase || !userId) {
    const key = localKey('campaigns', userId)
    localStorage.setItem(key, JSON.stringify(readLocal<CampaignRecord[]>(key, []).filter(row => row.id !== id)))
    return
  }

  const { error } = await supabase.from('campaigns').delete().eq('id', id).eq('user_id', userId)
  if (error) throw error
}

export async function listUsage(userId?: string | null): Promise<UsageRecord[]> {
  if (!supabase || !userId) return readLocal(localKey('usage', userId), [])
  const { data, error } = await supabase.from('ai_usage').select('id,tool,created_at').eq('user_id', userId).order('created_at', { ascending: false })
  if (error) throw error
  return (data || []).map(row => ({ id: String(row.id), tool: row.tool, createdAt: row.created_at }))
}

export async function recordUsage(userId: string | null, tool: string): Promise<void> {
  if (!supabase || !userId) {
    const key = localKey('usage', userId)
    const current = readLocal<UsageRecord[]>(key, [])
    localStorage.setItem(key, JSON.stringify([{ id: crypto.randomUUID(), tool, createdAt: new Date().toISOString() }, ...current]))
    return
  }
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession()
  if (sessionError) throw new Error(formatAnalyticsSaveError(sessionError))
  if (!sessionData.session || sessionData.session.user.id !== userId) {
    throw new Error('Analytics could not be saved because the authenticated Supabase session does not match the current user. Sign in again.')
  }
  const { error } = await supabase.from('ai_usage').insert({ user_id: userId, tool })
  if (error) throw new Error(formatAnalyticsSaveError(error))
}
