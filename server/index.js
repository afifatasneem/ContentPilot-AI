import express from 'express'
import cors from 'cors'
import 'dotenv/config'
import { GoogleGenerativeAI } from '@google/generative-ai'
import { createClient } from '@supabase/supabase-js'
import { verifySupabaseAccessToken } from './auth.js'
import { describeGeminiError } from './gemini-errors.js'

const app = express()
app.disable('x-powered-by')
const geminiApiKey = process.env.GEMINI_API_KEY?.trim()
const hasGeminiApiKey = Boolean(geminiApiKey && !/^your[_ -]?gemini[_ -]?api[_ -]?key$/i.test(geminiApiKey))
const geminiModelName = process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite'
const allowedOrigins = (process.env.ALLOWED_ORIGINS || 'http://localhost:5173').split(',').map(origin => origin.trim())

function isValidSupabasePublicConfig(url, key) {
  if (!url || !key || /^(your[-_ ]|placeholder|replace[-_ ]|<)/i.test(key.trim())) return false
  try {
    const parsedUrl = new URL(url)
    if (parsedUrl.protocol !== 'https:' &&
      !(parsedUrl.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(parsedUrl.hostname))) return false
    if (/^sb_publishable_[A-Za-z0-9_-]{20,}$/.test(key)) return true
    const segments = key.split('.')
    if (segments.length !== 3 || !/^eyJ[A-Za-z0-9_-]+$/.test(segments[0]) ||
      !/^[A-Za-z0-9_-]+$/.test(segments[1]) || !/^[A-Za-z0-9_-]+$/.test(segments[2])) return false
    const encodedPayload = segments[1].replace(/-/g, '+').replace(/_/g, '/')
    const payload = JSON.parse(Buffer.from(encodedPayload, 'base64').toString('utf8'))
    const projectRef = parsedUrl.hostname.endsWith('.supabase.co') ? parsedUrl.hostname.split('.')[0] : null
    return payload.role === 'anon' && (!projectRef || payload.ref === projectRef)
  } catch {
    return false
  }
}

const production = process.env.NODE_ENV === 'production'
const serverSupabaseUrl = process.env.SUPABASE_URL
const serverSupabaseKey = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY
const browserSupabaseUrl = process.env.VITE_SUPABASE_URL
const browserSupabaseKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_ANON_KEY
const hasServerSupabaseConfig = Boolean(serverSupabaseUrl && serverSupabaseKey && isValidSupabasePublicConfig(serverSupabaseUrl, serverSupabaseKey))
const hasBrowserSupabaseConfig = Boolean(browserSupabaseUrl && browserSupabaseKey && isValidSupabasePublicConfig(browserSupabaseUrl, browserSupabaseKey))
const supabaseUrl = hasServerSupabaseConfig ? serverSupabaseUrl : !production && hasBrowserSupabaseConfig ? browserSupabaseUrl : undefined
const supabaseAnonKey = hasServerSupabaseConfig ? serverSupabaseKey : !production && hasBrowserSupabaseConfig ? browserSupabaseKey : undefined
const hasSupabaseConfig = Boolean(supabaseUrl && supabaseAnonKey)
const authClient = hasSupabaseConfig
  ? createClient(supabaseUrl, supabaseAnonKey, { auth: { persistSession: false, autoRefreshToken: false } })
  : null

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true)
    return callback(new Error('Origin is not allowed by CORS'))
  },
}))
app.use(express.json({ limit: '1mb' }))

const limiter = new Map()
app.use('/api', (req, res, next) => {
  const key = req.ip || 'unknown'
  const now = Date.now()
  const entries = (limiter.get(key) || []).filter(time => now - time < 60_000)
  if (entries.length >= 30) return res.status(429).json({ error: 'Too many requests. Please wait a minute.' })
  if (limiter.size > 5000) {
    for (const [ip, timestamps] of limiter) {
      if (!timestamps.some(time => now - time < 60_000)) limiter.delete(ip)
    }
  }
  entries.push(now)
  limiter.set(key, entries)
  next()
})

app.get('/api/health', (_req, res) => res.json({
  status: 'ok',
  aiConfigured: hasGeminiApiKey,
  model: geminiModelName,
  supabaseAuthConfigured: hasSupabaseConfig,
}))

app.post('/api/generate', async (req, res) => {
  const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : ''
  if (!prompt || prompt.length > 6000) return res.status(400).json({ error: 'Prompt is required and must be under 6,000 characters.' })
  if (production && !hasServerSupabaseConfig) {
    return res.status(503).json({ error: 'Configure valid SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY (or SUPABASE_ANON_KEY) server variables before enabling production AI requests.' })
  }
  const anySupabaseConfig = Boolean(serverSupabaseUrl || serverSupabaseKey || browserSupabaseUrl || browserSupabaseKey)
  if (anySupabaseConfig && !hasSupabaseConfig) {
    return res.status(503).json({ error: 'Supabase URL and public anon/publishable key must be valid and belong to the same project.' })
  }
  if (authClient) {
    const token = req.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1]
    const verification = await verifySupabaseAccessToken(authClient, token)
    if (!verification.valid) return res.status(verification.status).json({ error: verification.message, code: verification.code })
  }
  if (!hasGeminiApiKey) return res.status(503).json({ error: 'Gemini is not configured. Add a valid GEMINI_API_KEY to the project .env file, then restart the API server.' })
  try {
    const genAI = new GoogleGenerativeAI(geminiApiKey)
    const model = genAI.getGenerativeModel({ model: geminiModelName })
    const result = await model.generateContent(prompt)
    const text = result.response.text()?.trim()
    if (!text) return res.status(502).json({ error: 'Gemini returned an empty response. Please try again with a different prompt.' })
    return res.json({ text })
  } catch (error) {
    const failure = describeGeminiError(error, geminiApiKey)
    console.error('Gemini generation failed:', JSON.stringify({
      status: failure.status || 'no HTTP response',
      model: geminiModelName,
      providerMessage: failure.detail || 'unavailable',
    }))
    const message = failure.message
    return res.status(502).json({ error: message, providerStatus: failure.status || null })
  }
})

app.use('/api', (_req, res) => res.status(404).json({ error: 'API endpoint not found.' }))

app.use((error, _req, res, _next) => {
  if (error?.type === 'entity.parse.failed') return res.status(400).json({ error: 'Request body must be valid JSON.' })
  if (error?.type === 'entity.too.large') return res.status(413).json({ error: 'Request body is too large.' })
  if (error?.message === 'Origin is not allowed by CORS') return res.status(403).json({ error: 'This origin is not allowed.' })
  console.error('API request failed:', error instanceof Error ? error.message : 'Unknown error')
  return res.status(500).json({ error: 'The server could not process this request.' })
})

const port = Number(process.env.PORT || 8787)
app.listen(port, () => console.log(`ContentPilot API listening on http://localhost:${port}`))
