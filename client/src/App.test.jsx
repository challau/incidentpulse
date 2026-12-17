import { act, render, screen, waitFor } from '@testing-library/react'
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
  '/incidents': { rows: [], total: 0 },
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
  it('keeps a new login when the initial session lookup fails late', async () => {
    const lookup = Promise.withResolvers()
    api.get.mockReturnValueOnce(lookup.promise)
    api.post.mockResolvedValue({ name: 'Owner' })
    visit('/login')
    await userEvent.type(await screen.findByLabelText('Email'), 'owner@example.test')
    await userEvent.type(screen.getByLabelText('Password'), 'Secret123')
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }))
    expect(await screen.findByText('No monitors yet')).toBeVisible()
    await act(async () => lookup.reject(new Error('Late response')))
    expect(screen.queryByText('API unavailable')).not.toBeInTheDocument()
    expect(screen.getByText('No monitors yet')).toBeVisible()
  })
  it('clears only the monitor filter and keeps the URL consistent on the incident list', async () => {
    visit('/incidents?monitorId=abcdef0123456789abcdef01')
    await userEvent.selectOptions(await screen.findByLabelText('Status'), 'ACTIVE')
    await userEvent.click(screen.getByRole('button', { name: 'Clear monitor filter' }))
    expect(screen.getByLabelText('Status')).toHaveValue('ACTIVE')
    expect(location.search).toBe('?status=ACTIVE')
    expect(api.get).toHaveBeenLastCalledWith('/incidents?status=ACTIVE', expect.anything())
  })
  it('validates passwords and email before submitting', async () => {
    api.get.mockResolvedValue(null)
    visit('/register')
    await userEvent.click(await screen.findByRole('button', { name: 'Create account' }))
    expect(await screen.findByText('Enter a valid email address')).toBeVisible()
    expect(screen.getByText(/Use at least 8/)).toBeVisible()
    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription(
      'Enter a valid email address',
    )
    expect(screen.getByLabelText('Password')).toHaveAccessibleDescription(
      /8\+ characters.*Use at least 8/,
    )
    expect(api.post).not.toHaveBeenCalled()
  })
  it('shows a useful empty dashboard', async () => {
    visit('/dashboard')
    expect(await screen.findByText('No monitors yet')).toBeVisible()
    expect(screen.getAllByRole('button', { name: 'Add monitor' })).toHaveLength(2)
    expect(screen.queryByText(/Review incidents/)).not.toBeInTheDocument()
  })
  it('keeps an older unresolved incident visible without counting it as new', async () => {
    const stats = {
      counts: { total: 1, UP: 0, DOWN: 0, PAUSED: 1, PENDING: 0 },
      incident: { active: 1, total: 1 },
      total: 0,
      successful: 0,
      uptime: null,
      average: null,
      recent: [],
      trend: [],
    }
    api.get.mockImplementation(async (path) =>
      path.startsWith('/dashboard/stats') ? stats : data[path.split('?')[0]],
    )
    visit('/dashboard')
    const link = await screen.findByRole('link', { name: /Review incidents/ })
    expect(link).toHaveAttribute('href', '/incidents?status=ACTIVE')
    expect(
      screen.getByText('New incidents').closest('section').querySelector('strong'),
    ).toHaveTextContent('0')
    expect(screen.getByText('0 offline · 1 active incident')).toBeVisible()
  })
  it('recovers a failed list request after retry', async () => {
    api.get
      .mockResolvedValueOnce({ name: 'Owner' })
      .mockRejectedValueOnce(new Error('Connection lost'))
    visit('/monitors')
    await userEvent.click(await screen.findByRole('button', { name: 'Retry' }))
    expect(await screen.findByText('No monitors yet')).toBeVisible()
  })
  it('can return to the last available page after deleting the final row', async () => {
    api.get
      .mockResolvedValueOnce({ name: 'Owner' })
      .mockResolvedValueOnce({ page: 2, pages: 1, total: 10, rows: [] })
    visit('/monitors?page=2&status=UP')
    await userEvent.click(
      await screen.findByRole('button', { name: 'Return to available results' }),
    )
    expect(location.search).toBe('?page=1&status=UP')
    expect(await screen.findByText('No matching monitors.')).toBeVisible()
  })
  it('keeps unsaved profile edits when a monitor is created from settings', async () => {
    const user = userEvent.setup()
    visit('/settings')
    const name = await screen.findByLabelText('Full name')
    await user.type(name, ' draft')
    await user.click(screen.getByRole('button', { name: 'Add monitor' }))
    await user.type(screen.getByLabelText('Monitor name'), 'Draft API')
    await user.type(screen.getByLabelText('Website URL'), 'https://app.example.org/')
    await user.click(screen.getByRole('dialog').querySelector('form button'))
    expect(await screen.findByText(/Initial check scheduled/)).toBeVisible()
    expect(screen.getByLabelText('Full name')).toHaveValue('Owner draft')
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
    expect(screen.getByLabelText('Check interval')).toHaveValue('60')
    await user.type(url, 'bad')
    const submit = screen.getByRole('dialog').querySelector('form button')
    await user.click(submit)
    expect(await screen.findByRole('alert')).toHaveTextContent('public HTTP')
    expect(url).toHaveAttribute('aria-invalid', 'true')
    expect(url).toHaveAccessibleDescription(/public HTTP/)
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
