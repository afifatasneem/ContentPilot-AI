export async function verifySupabaseAccessToken(authClient, token) {
  if (!token) {
    return { valid: false, status: 401, code: 'AUTH_TOKEN_MISSING', message: 'Sign in to generate content.' }
  }

  try {
    const { data, error } = await authClient.auth.getUser(token)
    if (!error && data?.user) return { valid: true, user: data.user }

    const errorMessage = error instanceof Error ? error.message : ''
    if (/invalid api key|apikey is invalid/i.test(errorMessage)) {
      return { valid: false, status: 503, code: 'SUPABASE_API_KEY_INVALID', message: 'The API server Supabase key was rejected. Check SUPABASE_URL and SUPABASE_ANON_KEY, then restart the API server.' }
    }

    const status = Number(error?.status)
    if (status >= 500 || !status) {
      return { valid: false, status: 503, code: 'SUPABASE_AUTH_UNAVAILABLE', message: 'Supabase could not validate the session right now. Please try again.' }
    }

    return { valid: false, status: 401, code: 'AUTH_TOKEN_INVALID', message: 'Your session is invalid or expired. Refresh your session or sign in again.' }
  } catch {
    return { valid: false, status: 503, code: 'SUPABASE_AUTH_UNAVAILABLE', message: 'Supabase could not validate the session right now. Please try again.' }
  }
}
