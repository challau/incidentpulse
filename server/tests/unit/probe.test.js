import { it, expect, vi } from 'vitest'
import { destinationPolicy, isPublic } from '../../src/services/destination.js'
import { makeProbe } from '../../src/services/probe.js'
import { metrics } from '../../src/services/analytics.service.js'
import { monitorSchema } from '../../../shared/validation.js'
const monitor = {
  name: 'Test',
  url: 'https://app.example.org/',
  timeoutMs: 1000,
  expectedStatusCode: 200,
}
const record = { address: '8.8.8.8', family: 4 }
const resolve = destinationPolicy(['app.example.org'], async () => [record])
it.each([
  '127.0.0.1',
  '10.0.0.4',
  '169.254.169.254',
  '192.168.1.1',
  '100.64.0.1',
  '::1',
  'fc00::1',
  'fe80::1',
  '::ffff:127.0.0.1',
  '2001:db8::1',
  '168.63.129.16',
])('blocks %s', (address) => expect(isPublic(address)).toBe(false))
it('accepts global v6', () => expect(isPublic('2606:4700:4700::1111')).toBe(true))
it.each([
  'ftp://app.example.org',
  'http://user:pass@app.example.org',
  'http://app.example.org:9000',
  'bad',
])('rejects %s', (url) => expect(monitorSchema.safeParse({ ...monitor, url }).success).toBe(false))
it('rejects unapproved hosts', async () =>
  expect(resolve('https://other.example.org', AbortSignal.timeout(100))).rejects.toMatchObject({
    status: 400,
  }))
it('checks every DNS answer', async () => {
  const policy = destinationPolicy(['app.example.org'], async () => [
    record,
    { address: '::1', family: 6 },
  ])
  await expect(policy(monitor.url, AbortSignal.timeout(100))).rejects.toThrow('public addresses')
})
it('passes one validated IP to the HTTP client', async () => {
  const request = vi.fn(async () => 200)
  const result = await makeProbe(resolve, request)(monitor)
  expect(result.success).toBe(true)
  expect(request.mock.calls[0][0]).toMatchObject(record)
})
it.each([302, 503])('records unexpected HTTP %s without a second request', async (code) => {
  const request = vi.fn(async () => code)
  expect(await makeProbe(resolve, request)(monitor)).toMatchObject({
    statusCode: code,
    success: false,
    errorType: 'HTTP',
  })
  expect(request).toHaveBeenCalledTimes(1)
})
it('does not invent uptime', () =>
  expect(metrics()).toMatchObject({ uptime: null, average: null, total: 0 }))
it('counts completed checks', () => expect(metrics({ total: 4, successful: 3 }).uptime).toBe(75))
