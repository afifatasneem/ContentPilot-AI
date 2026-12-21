import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { supabaseConfigurationError } from './lib/backend'
import App from './App'

let restoreClipboard:(()=>void)|undefined

describe('ContentPilot', () => {
  beforeEach(() => {
    localStorage.clear()
    window.history.pushState({}, '', '/')
    vi.restoreAllMocks()
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    restoreClipboard?.()
    restoreClipboard=undefined
  })

  it('renders the landing page headline', () => {
    render(<App />)
    expect(screen.getByText(/Create better content/i)).toBeInTheDocument()
  })

  it.skipIf(!supabaseConfigurationError)('requires Supabase configuration for account sign-in', async () => {
    window.history.pushState({}, '', '/login')
    render(<App />)
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'person@example.com' } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'long-enough-password' } })
    fireEvent.click(screen.getAllByRole('button', { name: 'Sign in' })[0])
    expect(await screen.findByRole('alert')).toHaveTextContent(/Authentication is not configured/i)
  })

  it('rejects short passwords during signup', async () => {
    window.history.pushState({}, '', '/signup')
    render(<App />)
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'person@example.com' } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'short' } })
    fireEvent.submit(screen.getByLabelText('Email').closest('form')!)
    expect(await screen.findByRole('alert')).toHaveTextContent(/at least 8 characters/i)
  })

  it('keeps app routes protected and allows explicit demo access', async () => {
    window.history.pushState({}, '', '/app/dashboard')
    render(<App />)
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Continue in demo workspace' }))
    expect(await screen.findByText(/Data is stored in this browser/i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Dashboard' })).toBeInTheDocument()
  })

  it('generates, saves, searches, and deletes content in demo mode', async () => {
    localStorage.setItem('cp-demo-mode', 'true')
    window.history.pushState({}, '', '/app/dashboard')
    const fetchMock=vi.fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: async () => JSON.stringify({ text: 'A generated article with useful advice.' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: async () => JSON.stringify({ text: 'A regenerated article with useful advice.' }),
      })
    vi.stubGlobal('fetch', fetchMock)
    const clipboardDescriptor=Object.getOwnPropertyDescriptor(navigator,'clipboard')
    const writeText=vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText}})
    restoreClipboard=()=>clipboardDescriptor
      ?Object.defineProperty(navigator,'clipboard',clipboardDescriptor)
      :Reflect.deleteProperty(navigator,'clipboard')
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(<App />)
    fireEvent.click(await screen.findByRole('link', { name: 'AI Generator' }))
    fireEvent.change(screen.getByLabelText('Topic / Brief'), { target: { value: 'Useful advice' } })
    fireEvent.click(screen.getByRole('button', { name: 'Generate content' }))
    expect(await screen.findByDisplayValue('A generated article with useful advice.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Copy generated content' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Copied to clipboard.')
    expect(writeText).toHaveBeenCalledWith('A generated article with useful advice.')
    fireEvent.click(screen.getByRole('button', { name: 'Regenerate' }))
    expect(await screen.findByDisplayValue('A regenerated article with useful advice.')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(2)
    fireEvent.click(screen.getByRole('button', { name: 'Save to library' }))
    await waitFor(() => expect(JSON.parse(localStorage.getItem('cp-content-demo') || '[]')).toHaveLength(1))
    fireEvent.click(screen.getByRole('link', { name: 'Content Library' }))
    expect(await screen.findByText('Useful advice')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Search content'), { target: { value: 'missing title' } })
    expect(await screen.findByText(/No matching content/i)).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Search content'), { target: { value: 'Useful advice' } })
    expect(await screen.findByText('Useful advice')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Search content'), { target: { value: '' } })
    fireEvent.click(screen.getByRole('button', { name: 'Delete Useful advice' }))
    await waitFor(() => expect(screen.getByText(/Your library is empty/i)).toBeInTheDocument())
  })

  it('disables generation and ignores duplicate clicks while a request is pending', async () => {
    localStorage.setItem('cp-demo-mode', 'true')
    window.history.pushState({}, '', '/app/dashboard')
    type MockResponse={ok:boolean;status:number;text:()=>Promise<string>}
    let finishRequest:(response:MockResponse)=>void=()=>{throw new Error('Request was not initialized')}
    const pendingRequest=new Promise<MockResponse>(resolve=>{finishRequest=resolve})
    const fetchMock=vi.fn().mockReturnValue(pendingRequest)
    vi.stubGlobal('fetch',fetchMock)
    render(<App />)
    fireEvent.click(await screen.findByRole('link', { name: 'AI Generator' }))
    fireEvent.change(screen.getByLabelText('Topic / Brief'), { target: { value: 'Traveling' } })
    fireEvent.click(screen.getByRole('button', { name: 'Generate content' }))
    const generatingButton=screen.getByRole('button', { name: 'Generating...' })
    expect(generatingButton).toBeDisabled()
    fireEvent.click(generatingButton)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    finishRequest({ok:true,status:200,text:async()=>JSON.stringify({text:'Travel content'})})
    expect(await screen.findByDisplayValue('Travel content')).toBeInTheDocument()
  })

  it('shows useful errors for empty, invalid, and HTTP error responses', async () => {
    localStorage.setItem('cp-demo-mode', 'true')
    window.history.pushState({}, '', '/app/dashboard')
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce({ ok: true, status: 200, text: async () => '' })
      .mockResolvedValueOnce({ ok: true, status: 200, text: async () => '<html>proxy error</html>' })
      .mockResolvedValueOnce({ ok: false, status: 500, text: async () => '<html>proxy unavailable</html>' })
      .mockResolvedValueOnce({ ok: false, status: 503, text: async () => JSON.stringify({ error: 'Gemini is not configured.' }) }))
    render(<App />)
    fireEvent.click(await screen.findByRole('link', { name: 'AI Generator' }))
    fireEvent.change(screen.getByLabelText('Topic / Brief'), { target: { value: 'Traveling' } })

    fireEvent.click(screen.getByRole('button', { name: 'Generate content' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/empty or invalid response/i)
    fireEvent.click(screen.getByRole('button', { name: 'Generate content' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/empty or invalid response/i)
    fireEvent.click(screen.getByRole('button', { name: 'Generate content' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/AI server returned an unreadable error.*npm run server/i)
    fireEvent.click(screen.getByRole('button', { name: 'Generate content' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Gemini is not configured.')
  })

  it('explains how to recover when the API server cannot be reached', async () => {
    localStorage.setItem('cp-demo-mode', 'true')
    window.history.pushState({}, '', '/app/dashboard')
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    render(<App />)
    fireEvent.click(await screen.findByRole('link', { name: 'AI Generator' }))
    fireEvent.change(screen.getByLabelText('Topic / Brief'), { target: { value: 'Traveling' } })
    fireEvent.click(screen.getByRole('button', { name: 'Generate content' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/Could not reach the AI server.*npm run server/i)
  })
})
