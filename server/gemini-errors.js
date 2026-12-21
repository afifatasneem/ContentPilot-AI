function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function sanitizeGeminiErrorMessage(message, apiKey) {
  if (!message) return ''
  let safeMessage = String(message)
  if (apiKey) safeMessage = safeMessage.replace(new RegExp(escapeRegExp(apiKey), 'g'), '[redacted]')
  safeMessage = safeMessage
    .replace(/(https?:\/\/[^\s?]+)\?[^\s]*/gi, '$1?[redacted]')
    .replace(/([?&](?:key|api_key)=)[^&\s]+/gi, '$1[redacted]')
    .replace(/\bAIza[A-Za-z0-9_-]{20,}\b/g, '[redacted]')
  return safeMessage.slice(0, 500)
}

function providerMessage(error) {
  if (typeof error?.errorDetails === 'string') return error.errorDetails
  if (Array.isArray(error?.errorDetails)) return error.errorDetails.map(item => item?.reason || item?.message || '').filter(Boolean).join('; ')
  const message = error instanceof Error ? error.message : ''
  const match = message.match(/\[\d{3}\s+[^\]]+\]\s*([\s\S]*)$/)
  return match?.[1] || error?.statusText || ''
}

export function describeGeminiError(error, apiKey) {
  const status = Number(error?.status) || 0
  const detail = sanitizeGeminiErrorMessage(providerMessage(error), apiKey)
  let summary

  if (status === 400) summary = 'Gemini rejected the request (HTTP 400). Check the prompt and request format.'
  else if (status === 401) summary = 'Gemini authentication failed (HTTP 401). The configured API key was not accepted.'
  else if (status === 403) summary = 'Gemini denied access (HTTP 403). Check API access, project eligibility, and API-key restrictions.'
  else if (status === 404) summary = 'Gemini returned HTTP 404. The model or API endpoint was not found or is unavailable to this API key; verify GEMINI_MODEL.'
  else if (status === 429) summary = 'Gemini quota or rate limit was reached (HTTP 429).'
  else if (status) summary = `Gemini request failed (HTTP ${status}).`
  else summary = 'Gemini request failed before an HTTP response was received.'

  return {
    status,
    detail,
    message: detail ? `${summary} Provider message: ${detail}` : summary,
  }
}