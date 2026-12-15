import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { api } from './services/api'
import App from './App'
vi.mock('./services/api', () => ({ api: { get: vi.fn(), post: vi.fn() } }))
const data = {
  '/auth/me': { name: 'Owner' },
  '/dashboard/stats': { counts: { total: 0 }, total: 0, incident: { total: 0 } },
  '/monitors': { rows: [], total: 0 },
  '/dashboard/activity': [],
}
function visit(path) {
  history.replaceState({}, '', path)
  render(<App />)
}
beforeEach(() => {
  vi.resetAllMocks()
  api.get.mockImplementation(async (p) => data[p.split('?')[0]])
})
describe('Workspace', () => {
  it('validates passwords and email before submitting', async () => {
    api.get.mockResolvedValue(null)
    visit('/register')
    await userEvent.click(await screen.findByRole('button', { name: 'Create account' }))
    expect(await screen.findByText('Enter a valid email address')).toBeVisible()
    expect(screen.getByText(/Use at least 8/)).toBeVisible()
    expect(api.post).not.toHaveBeenCalled()
  })
  it('shows a useful empty dashboard', async () => {
    visit('/dashboard')
    expect(await screen.findByText('No monitors yet')).toBeVisible()
    expect(screen.getAllByRole('button', { name: 'Add monitor' })).toHaveLength(2)
  })
  it('handles API failures', async () => {
    api.get.mockRejectedValue(new Error('Service unavailable'))
    visit('/dashboard')
    expect(await screen.findByText('API unavailable')).toBeVisible()
    expect(screen.getByText('Retry')).toBeVisible()
  })
  it('redirects unauthorized users', async () => {
    api.get.mockResolvedValue(null)
    visit('/settings')
    expect(await screen.findByText('Welcome back')).toBeVisible()
  })
  it('validates and creates a monitor with defaults', async () => {
    const user = userEvent.setup()
    visit('/monitors')
    await user.click((await screen.findAllByRole('button', { name: 'Add monitor' }))[0])
    await user.type(screen.getByLabelText('Monitor name'), 'Example API')
    const url = screen.getByLabelText('Website URL')
    await user.type(url, 'bad')
    const submit = screen.getByRole('dialog').querySelector('form button')
    await user.click(submit)
    expect(await screen.findByRole('alert')).toHaveTextContent('public HTTP')
    await user.clear(url)
    await user.type(url, 'https://app.example.org/')
    await user.click(submit)
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith('/monitors', {
        url: 'https://app.example.org/',
        name: 'Example API',
        intervalSeconds: 60,
        timeoutMs: 10000,
        expectedStatusCode: 200,
        notificationsEnabled: true,
      }),
    )
    expect(await screen.findByText(/Initial check scheduled/)).toBeVisible()
  })
})
