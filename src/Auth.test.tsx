import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { signInWithPassword, signUp, getCurrentAccessToken } = vi.hoisted(() => ({
  signInWithPassword: vi.fn(),
  signUp: vi.fn(),
  getCurrentAccessToken: vi.fn(),
}))

vi.mock('./lib/backend', () => ({
  supabase: {
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
      onAuthStateChange: vi.fn().mockReturnValue({ data: { subscription: { unsubscribe: vi.fn() } } }),
      signInWithPassword,
      signUp,
    },
  },
  supabaseConfigurationError: null,
  getCurrentAccessToken,
  listContent: vi.fn().mockResolvedValue([]),
  createContent: vi.fn(),
  updateContent: vi.fn(),
  removeContent: vi.fn(),
  listCampaigns: vi.fn().mockResolvedValue([]),
  saveCampaign: vi.fn(),
  removeCampaign: vi.fn(),
  listUsage: vi.fn().mockResolvedValue([]),
  recordUsage: vi.fn(),
}))

import App from './App'

describe('Supabase sign-in flow', () => {
  beforeEach(() => {
    localStorage.clear()
    window.history.pushState({}, '', '/login')
    signInWithPassword.mockReset()
    signUp.mockReset()
    getCurrentAccessToken.mockReset().mockResolvedValue('fresh-session-token')
  })
  afterEach(cleanup)

  it('sets the returned session and redirects valid users to the dashboard', async () => {
    const session = {
      access_token: 'test-access-token',
      refresh_token: 'test-refresh-token',
      expires_in: 3600,
      token_type: 'bearer',
      user: { id: 'user-1', email: 'writer@example.com' },
    }
    signInWithPassword.mockResolvedValue({ data: { session }, error: null })
    render(<App />)
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'writer@example.com' } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'correct-password' } })
    fireEvent.click(screen.getAllByRole('button', { name: 'Sign in' })[0])
    expect(await screen.findByRole('heading', { name: 'Good morning, Afifa' })).toBeInTheDocument()
    expect(signInWithPassword).toHaveBeenCalledWith({ email: 'writer@example.com', password: 'correct-password' })
    expect(screen.getByText('writer@example.com')).toBeInTheDocument()
    expect(localStorage.getItem('cp-demo-mode')).toBeNull()
  })

  it('shows a clear error for incorrect credentials and stays on sign-in', async () => {
    signInWithPassword.mockResolvedValue({ data: { session: null }, error: new Error('Invalid login credentials') })
    render(<App />)
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'writer@example.com' } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'wrong-password' } })
    fireEvent.click(screen.getAllByRole('button', { name: 'Sign in' })[0])
    expect(await screen.findByRole('alert')).toHaveTextContent(/Email or password is incorrect/i)
    expect(screen.getByRole('heading', { name: 'Welcome back' })).toBeInTheDocument()
  })

  it('explains how to correct a rejected Supabase API key', async () => {
    signInWithPassword.mockResolvedValue({ data: { session: null }, error: new Error('Invalid API key') })
    render(<App />)
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'writer@example.com' } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'valid-password' } })
    fireEvent.click(screen.getAllByRole('button', { name: 'Sign in' })[0])
    expect(await screen.findByRole('alert')).toHaveTextContent(/public anon\/publishable key are from the same project/i)
  })

  it('switches from sign-in to account creation and shows the email confirmation message', async () => {
    signUp.mockResolvedValue({
      data: { session: null, user: { id: 'user-2', email: 'new@example.com' } },
      error: null,
    })
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByRole('heading', { name: 'Create your account' })).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'new@example.com' } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'a-strong-password' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByRole('status')).toHaveTextContent(/Check your inbox for a confirmation link/i)
    expect(signUp).toHaveBeenCalledWith({ email: 'new@example.com', password: 'a-strong-password' })
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument()
  })

  it('redirects new users to the dashboard when signup returns a session', async () => {
    const session = {
      access_token: 'test-access-token',
      refresh_token: 'test-refresh-token',
      expires_in: 3600,
      token_type: 'bearer',
      user: { id: 'user-3', email: 'confirmed@example.com' },
    }
    signUp.mockResolvedValue({ data: { session, user: session.user }, error: null })
    window.history.pushState({}, '', '/signup')
    render(<App />)
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'confirmed@example.com' } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'a-strong-password' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByRole('heading', { name: 'Good morning, Afifa' })).toBeInTheDocument()
    expect(screen.getByText('confirmed@example.com')).toBeInTheDocument()
  })

  it('sends the latest session access token as a bearer token for generation', async () => {
    const session = {
      access_token: 'login-session-token',
      refresh_token: 'test-refresh-token',
      expires_in: 3600,
      token_type: 'bearer',
      user: { id: 'user-4', email: 'writer@example.com' },
    }
    signInWithPassword.mockResolvedValue({ data: { session }, error: null })
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ text: 'Generated securely.' }),
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<App />)
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'writer@example.com' } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'correct-password' } })
    fireEvent.click(screen.getAllByRole('button', { name: 'Sign in' })[0])
    await screen.findByRole('heading', { name: 'Good morning, Afifa' })
    fireEvent.click(screen.getByRole('link', { name: 'AI Generator' }))
    fireEvent.change(screen.getByLabelText('Topic / Brief'), { target: { value: 'Session security' } })
    fireEvent.click(screen.getByRole('button', { name: 'Generate content' }))
    expect(await screen.findByDisplayValue('Generated securely.')).toBeInTheDocument()
    expect(getCurrentAccessToken).toHaveBeenCalledOnce()
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe('Bearer fresh-session-token')
  })

  it('refreshes the session and retries generation once after an auth rejection', async () => {
    const session = {
      access_token: 'old-token',
      refresh_token: 'test-refresh-token',
      expires_in: 3600,
      token_type: 'bearer',
      user: { id: 'user-5', email: 'writer@example.com' },
    }
    signInWithPassword.mockResolvedValue({ data: { session }, error: null })
    getCurrentAccessToken.mockImplementation((_client, forceRefresh) => Promise.resolve(forceRefresh ? 'refreshed-token' : 'old-token'))
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: false, status: 401, text: async () => JSON.stringify({ error: 'Your session is invalid or expired.' }) })
      .mockResolvedValueOnce({ ok: true, status: 200, text: async () => JSON.stringify({ text: 'Generation retried.' }) })
    vi.stubGlobal('fetch', fetchMock)
    render(<App />)
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'writer@example.com' } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'correct-password' } })
    fireEvent.click(screen.getAllByRole('button', { name: 'Sign in' })[0])
    await screen.findByRole('heading', { name: 'Good morning, Afifa' })
    fireEvent.click(screen.getByRole('link', { name: 'AI Generator' }))
    fireEvent.change(screen.getByLabelText('Topic / Brief'), { target: { value: 'Retry token' } })
    fireEvent.click(screen.getByRole('button', { name: 'Generate content' }))
    expect(await screen.findByDisplayValue('Generation retried.')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe('Bearer old-token')
    expect(fetchMock.mock.calls[1][1].headers.Authorization).toBe('Bearer refreshed-token')
    expect(getCurrentAccessToken).toHaveBeenCalledTimes(2)
  })
})
