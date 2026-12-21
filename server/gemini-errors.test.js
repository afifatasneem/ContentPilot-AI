// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { describeGeminiError } from './gemini-errors.js'

describe('Gemini provider error diagnostics', () => {
  it.each([
    [400, /rejected the request/],
    [401, /authentication failed/],
    [403, /denied access/],
    [404, /model or API endpoint was not found or is unavailable/],
    [429, /quota or rate limit was reached/],
  ])('classifies HTTP %i with a specific message', (status, expected) => {
    const error = Object.assign(new Error(`Error fetching from https://generativelanguage.googleapis.com/v1beta/models/test:generateContent?key=private-key: [${status} Provider status] details`), {
      status,
      statusText: 'Provider status',
    })
    const diagnostic = describeGeminiError(error, 'private-key')
    expect(diagnostic.status).toBe(status)
    expect(diagnostic.message).toMatch(expected)
    expect(diagnostic.message).toContain('Provider message: details')
    expect(diagnostic.message).not.toContain('private-key')
    expect(diagnostic.message).not.toContain('?key=')
  })

  it('handles failures without an HTTP status', () => {
    expect(describeGeminiError(new TypeError('network failed'), 'secret').message)
      .toMatch(/before an HTTP response was received/i)
  })
})