import { expect, it, vi } from 'vitest'
import { api } from './api'

const response = (status, data) => ({ adapter: async (config) => ({ status, data, config }) })

it('rejects an HTML fallback and a missing data envelope instead of accepting a blank login', async () => {
  for (const body of ['<html>Application</html>', {}, null]) {
    await expect(api.get('/auth/me', response(200, body))).rejects.toThrow(
      'Unexpected API response',
    )
  }
})

it('unwraps valid JSON and allows an empty logout response', async () => {
  await expect(api.get('/auth/me', response(200, { data: { name: 'Owner' } }))).resolves.toEqual({
    name: 'Owner',
  })
  await expect(api.post('/auth/logout', {}, response(204, ''))).resolves.toBeUndefined()
})

it('expires only the session that sent the failed request', async () => {
  const expired = vi.fn()
  window.addEventListener('expired', expired)
  const pending = Promise.withResolvers()
  const unauthorized = async (config) => {
    await pending.promise
    throw Object.assign(new Error('Unauthorized'), { config, response: { status: 401 } })
  }
  try {
    const oldRequest = api.get('/monitors', { adapter: unauthorized })
    await api.post('/auth/login', {}, response(200, { data: { name: 'Owner' } }))
    pending.resolve()
    await expect(oldRequest).rejects.toMatchObject({ status: 401 })
    expect(expired).not.toHaveBeenCalled()
    await expect(api.get('/monitors', { adapter: unauthorized })).rejects.toMatchObject({
      status: 401,
    })
    expect(expired).toHaveBeenCalledTimes(1)
  } finally {
    window.removeEventListener('expired', expired)
  }
})
