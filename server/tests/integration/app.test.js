import { beforeAll, afterAll, expect, it, vi } from 'vitest'
import request from 'supertest'
import mongoose from 'mongoose'
import http from 'node:http'
import nodemailer from 'nodemailer'
import { SMTPServer } from 'smtp-server'
import { randomBytes } from 'node:crypto'
import { database } from '../../../scripts/mongo.js'
import { createApp } from '../../src/app.js'
import { connect } from '../../src/config/db.js'
import { Monitor, Incident, HealthCheck, Notification, User } from '../../src/models/index.js'
import { createMailer } from '../../src/services/notification.service.js'
import { createEngine } from '../../src/services/monitoring.service.js'
import { makeProbe } from '../../src/services/probe.js'
import { destinationPolicy } from '../../src/services/destination.js'
import { startJobs } from '../../src/jobs/monitoring.job.js'
const env = {
  CLIENT_URL: 'http://localhost:5173',
  JWT_SECRET: randomBytes(32).toString('hex'),
  JWT_EXPIRES_IN: '1h',
  HEALTH_CHECK_RETENTION_DAYS: 30,
  EMAIL_FROM: 'pulse@example.test',
}
const credentials = { email: 'owner@example.test', password: 'Secret123' }
const registration = { ...credentials, name: 'Owner' }
const input = { name: 'Service', url: 'https://app.example.org/health', intervalSeconds: 300 }
let mongo,
  web,
  app,
  owner,
  other,
  id,
  path,
  incident,
  code = 200,
  engine,
  token
let mode = 'normal'
const write = (agent, method, url, body = {}) =>
  agent[method]('/api' + url)
    .set('Origin', env.CLIENT_URL)
    .set('X-IncidentPulse', '1')
    .send(body)
const post = (url, body) => write(owner, 'post', url, body)
const get = async (url) => (await owner.get('/api' + url).expect(200)).body.data
const result = () => engine.run(id)
let hits = 0
beforeAll(async () => {
  mongo = await database()
  await connect({ ...env, MONGODB_URI: mongo.getUri('isolated_tests') })
  web = http.createServer((req, res) => {
    hits++
    if (mode === 'slow') return
    if (mode === 'large') return res.end(Buffer.alloc(1048577))
    res.writeHead(code, { Location: 'https://ignored.invalid' })
    res.end('Never store this response')
  })
  await new Promise((ok) => web.listen(0, '127.0.0.1', ok))
  const validate = destinationPolicy(['app.example.org', 'private.example.org'], async (host) => [
    { address: host.startsWith('private') ? '10.0.0.1' : '8.8.8.8', family: 4 },
  ])
  app = createApp(env, async (raw, signal) => {
    await validate(raw, signal)
    return {
      url: new URL('http://127.0.0.1:' + web.address().port + '/'),
      address: '127.0.0.1',
      family: 4,
    }
  })
  engine = app.locals.engine
  owner = request.agent(app)
  other = request.agent(app)
}, 90000)
afterAll(async () => {
  web?.closeAllConnections()
  web?.close()
  await engine?.stop()
  await mongoose.disconnect()
  await mongo?.stop()
})
it('requires authentication', () => request(app).get('/api/monitors').expect(401))
it('does not erase a newer login cookie on a late unauthorized response', async () => {
  const response = await request(app).get('/api/auth/me').expect(401)
  expect(response.headers['set-cookie']).toBeUndefined()
})
it('requires both the expected origin and custom header for writes', async () => {
  await owner.post('/api/auth/login').set('Origin', env.CLIENT_URL).send(credentials).expect(403)
  await owner
    .post('/api/auth/login')
    .set('Origin', 'https://other.example.test')
    .set('X-IncidentPulse', '1')
    .send(credentials)
    .expect(403)
})
it('rejects writes without CSRF protection', () =>
  owner.post('/api/auth/register').send(registration).expect(403))
it('registers and hides password hash', async () => {
  const r = await post('/auth/register', registration).expect(201)
  token = r.headers['set-cookie'][0].split(';')[0]
  expect(r.headers['set-cookie'][0]).toContain('HttpOnly')
  expect(r.body.data).not.toHaveProperty('passwordHash')
  expect((await User.findOne().select('+passwordHash')).passwordHash).not.toBe(credentials.password)
})
it('rejects duplicate email', () => post('/auth/register', registration).expect(409))
it('logs out and invalidates old JWT', async () => {
  await post('/auth/logout').expect(204)
  await owner.get('/api/auth/me').expect(401)
  await request(app).get('/api/auth/me').set('Cookie', token).expect(401)
})
it('rejects incorrect login', () =>
  post('/auth/login', { ...credentials, password: 'wrong' }).expect(401))
it('signs in', async () => {
  const response = await post('/auth/login', credentials).expect(200)
  token = response.headers['set-cookie'][0].split(';')[0]
})
it('changes profile and password', async () => {
  await write(owner, 'patch', '/users/profile', { name: 'Updated' }).expect(200)
  await write(owner, 'patch', '/users/password', {
    currentPassword: credentials.password,
    password: 'Another123',
  }).expect(200)
  expect((await get('/auth/me')).name).toBe('Updated')
  await request(app).get('/api/auth/me').set('Cookie', token).expect(401)
})
it.each(['bad', 'https://other.example.org', 'http://private.example.org'])(
  'rejects unsafe target %s',
  (url) => post('/monitors', { ...input, url }).expect(400),
)
it('rejects invalid intervals and owner overrides', async () => {
  await post('/monitors', { ...input, intervalSeconds: 5 }).expect(400)
  await post('/monitors', { ...input, userId: 'fake' }).expect(400)
})
it('creates pending monitor', async () => {
  const m = (await post('/monitors', input).expect(201)).body.data
  id = m._id
  path = '/monitors/' + id
  expect(m.status).toBe('PENDING')
})
it('shows empty history', async () =>
  expect(await get(path + '/stats')).toMatchObject({ uptime: null, average: null, total: 0 }))
it('partial edit preserves interval', async () => {
  const r = await write(owner, 'patch', path, { name: 'Edited' }).expect(200)
  expect(r.body.data).toMatchObject({ intervalSeconds: 300, name: 'Edited' })
})
it('rejects other users and invalid IDs', async () => {
  await write(other, 'post', '/auth/register', {
    ...registration,
    email: 'other@example.test',
  }).expect(201)
  for (const url of [path, path + '/history', path + '/stats'])
    await other.get('/api' + url).expect(404)
  await write(other, 'delete', path).expect(404)
  await write(other, 'post', path + '/check').expect(404)
  await owner.get('/api/monitors/invalid').expect(400)
})
it('pauses, skips scheduled and manual checks', async () => {
  await post(path + '/pause').expect(200)
  await post(path + '/check').expect(409)
  await engine.tick()
  expect(hits).toBe(0)
})
it('resumes and runs without a browser, persists HTTP result', async () => {
  await post(path + '/resume').expect(200)
  const stop = startJobs(createEngine(makeProbe(app.locals.resolve)), createMailer(env))
  try {
    await vi.waitFor(async () => expect((await Monitor.findById(id)).status).toBe('UP'), {
      timeout: 5000,
    })
  } finally {
    await stop()
  }
  expect(await HealthCheck.countDocuments()).toBe(1)
  expect(hits).toBe(1)
})
it('blocks overlaps', async () => {
  const first = result()
  await expect(result()).rejects.toMatchObject({ status: 409 })
  await first
})
it('enforces timeouts', async () => {
  mode = 'slow'
  try {
    expect(await makeProbe(app.locals.resolve)({ ...input, timeoutMs: 50 })).toMatchObject({
      success: false,
      errorType: 'TIMEOUT',
    })
  } finally {
    mode = 'normal'
  }
})
it('caps bodies', async () => {
  mode = 'large'
  try {
    expect(await makeProbe(app.locals.resolve)({ ...input, timeoutMs: 1000 })).toMatchObject({
      errorType: 'SIZE',
    })
  } finally {
    mode = 'normal'
  }
})
it('captures redirect without following it or exposing response body', async () => {
  code = 302
  const before = hits
  const check = (await post(path + '/check').expect(200)).body.data
  expect(check.statusCode).toBe(302)
  expect(hits - before).toBe(1)
  expect(JSON.stringify(check)).not.toContain('Never store')
  expect(await get(path)).toMatchObject({ status: 'UP', consecutiveFailures: 1 })
})
it('resets after a single failure', async () => {
  code = 200
  await result()
  expect(await get(path)).toMatchObject({ consecutiveFailures: 0, status: 'UP' })
  expect(await Incident.countDocuments()).toBe(0)
})
it('rolls back the third failure if queuing fails and opens once on retry', async () => {
  code = 503
  await result()
  await result()
  expect(await Incident.countDocuments()).toBe(0)
  const before = await HealthCheck.countDocuments()
  const failure = vi
    .spyOn(Notification, 'create')
    .mockRejectedValueOnce(new Error('Queue unavailable'))
  try {
    await expect(result()).rejects.toThrow('Queue unavailable')
    expect(await HealthCheck.countDocuments()).toBe(before)
    expect(await Incident.countDocuments()).toBe(0)
    expect(await get(path)).toMatchObject({ status: 'UP', consecutiveFailures: 2 })
  } finally {
    failure.mockRestore()
  }
  await result()
  expect((await get(path)).status).toBe('DOWN')
  incident = await Incident.findOne()
  expect(incident.status).toBe('OPEN')
})
it('enforces database uniqueness and keeps one alert during failure', async () => {
  await result()
  expect(await Incident.countDocuments()).toBe(1)
  expect(await Notification.countDocuments()).toBe(1)
  const duplicate = incident.toObject()
  delete duplicate._id
  await expect(Incident.create(duplicate)).rejects.toMatchObject({ code: 11000 })
  await write(owner, 'delete', path).expect(409)
})
it('protects incidents and analytics across users', async () => {
  await other.get('/api/incidents/' + incident.id).expect(404)
  await write(other, 'post', '/incidents/' + incident.id + '/notes', {
    text: 'Unauthorized',
  }).expect(404)
  expect((await other.get('/api/dashboard/stats')).body.data.total).toBe(0)
})
it('acknowledges once, stores notes, and remains active', async () => {
  const url = '/incidents/' + incident.id
  await write(owner, 'patch', url + '/acknowledge').expect(200)
  await write(owner, 'patch', url + '/acknowledge').expect(409)
  await post(url + '/notes', { text: 'Investigating' }).expect(201)
  await result()
  expect(await get(url)).toMatchObject({
    active: true,
    elapsedMs: expect.any(Number),
    status: 'ACKNOWLEDGED',
    notes: [{ text: 'Investigating' }],
  })
  expect((await get('/incidents?search=Edited&status=ACTIVE')).total).toBe(1)
})
it('resolves automatically and records exact duration', async () => {
  code = 200
  await result()
  await result()
  const recovered = await Incident.findById(incident.id)
  expect(recovered.status).toBe('RESOLVED')
  expect(recovered.durationMs).toBe(recovered.resolvedAt - recovered.detectedAt)
  expect((await get(path + '/stats')).incident.downtime).toBe(recovered.durationMs)
  expect(await Notification.countDocuments({ type: 'RECOVERED' })).toBe(1)
})
it('sends a down and recovery message once via a local SMTP sink', async () => {
  const messages = []
  const sink = new SMTPServer({
    disabledCommands: ['AUTH', 'STARTTLS'],
    onData(stream, session, cb) {
      let text = ''
      stream.on('data', (chunk) => (text += chunk))
      stream.on('end', () => {
        messages.push(text)
        cb()
      })
    },
  })
  await new Promise((ok) => sink.listen(0, '127.0.0.1', ok))
  try {
    const transport = nodemailer.createTransport({
      host: '127.0.0.1',
      port: sink.server.address().port,
      ignoreTLS: true,
    })
    const mailer = createMailer(env, transport)
    await mailer.flush()
    await mailer.flush()
    await mailer.flush()
    expect(messages).toHaveLength(2)
    expect(messages[0]).toContain('DOWN')
    expect(messages[1]).toContain('RECOVERED')
    expect(await Notification.countDocuments({ deliveryStatus: 'SENT' })).toBe(2)
  } finally {
    sink.close()
  }
})
it('reports real uptime and successful-only average', async () => {
  const all = await HealthCheck.find(),
    good = all.filter((c) => c.success)
  const stats = await get('/dashboard/stats')
  expect(stats.uptime).toBeCloseTo((good.length * 100) / all.length)
  expect(stats.average).toBe(
    Math.round(good.reduce((sum, c) => sum + c.responseTimeMs, 0) / good.length),
  )
  expect(stats.trend.reduce((n, b) => n + b.total, 0)).toBe(all.length)
  expect((await get('/monitors?search=Edited')).rows[0].recent.length).toBe(all.length)
  for (const metric of ['uptime', 'response-time', 'incidents'])
    expect(await get('/analytics/' + metric + '?range=30d')).toHaveLength(30)
})
it('records skipped and failed mail without blocking recovery', async () => {
  code = 500
  await result()
  await result()
  await result()
  await createMailer(env).flush()
  code = 200
  await result()
  await createMailer(env, {
    sendMail: async () => {
      throw Error('offline')
    },
  }).flush()
  expect(await Notification.countDocuments({ deliveryStatus: 'SKIPPED' })).toBe(1)
  expect(await Notification.countDocuments({ deliveryStatus: 'FAILED' })).toBe(1)
  expect((await get(path)).status).toBe('UP')
})
it('deletes monitor and preserves incidents', async () => {
  await write(owner, 'delete', path).expect(204)
  await owner.get('/api' + path).expect(404)
  expect((await get('/incidents')).total).toBe(2)
})
it('honors disabled notification preferences during both transitions', async () => {
  await write(owner, 'patch', '/users/preferences', { emailNotificationsEnabled: false }).expect(
    200,
  )
  const before = await Notification.countDocuments()
  const m = (await post('/monitors', input).expect(201)).body.data
  code = 503
  for (let i = 0; i < 3; i++) await engine.run(m._id)
  code = 200
  await engine.run(m._id)
  expect(await Notification.countDocuments()).toBe(before)
})
it('limits manual requests even for missing IDs', async () => {
  const statuses = []
  for (let i = 0; i < 13; i++) statuses.push((await post(path + '/check')).status)
  expect(statuses).toContain(429)
})
it('keeps the scheduled time on manual checks and non-probe edits', async () => {
  const settings = {
    intervalSeconds: 600,
    timeoutMs: 1234,
    expectedStatusCode: 201,
    notificationsEnabled: false,
  }
  const monitor = (await post('/monitors', { ...input, ...settings }).expect(201)).body.data
  const url = '/monitors/' + monitor._id
  const due = new Date(Date.now() + 45000)
  await Monitor.updateOne({ _id: monitor._id }, { nextCheckAt: due })
  await engine.run(monitor._id)
  expect((await get(url)).nextCheckAt).toBe(due.toISOString())
  await write(owner, 'patch', url, { name: 'Cosmetic edit' }).expect(200)
  expect(await get(url)).toMatchObject({ ...settings, nextCheckAt: due.toISOString() })
  await write(owner, 'patch', url, {}).expect(400)
  await write(owner, 'patch', url, { status: 'UP' }).expect(400)
})
it('separates failure streaks across check rules and keeps active incidents through paused edits', async () => {
  const monitor = (await post('/monitors', { ...input, expectedStatusCode: 201 }).expect(201)).body
    .data
  const url = '/monitors/' + monitor._id
  const run = () => engine.run(monitor._id)
  await run()
  await run()
  await post(url + '/pause').expect(200)
  await write(owner, 'patch', url, { expectedStatusCode: 202 }).expect(200)
  expect(await get(url)).toMatchObject({
    status: 'PAUSED',
    previousStatus: 'PENDING',
    consecutiveFailures: 0,
    nextCheckAt: null,
  })
  await post(url + '/resume').expect(200)
  await run()
  expect(await get(url)).toMatchObject({ status: 'PENDING', consecutiveFailures: 1 })
  await run()
  await run()
  await post(url + '/pause').expect(200)
  await write(owner, 'patch', url, { timeoutMs: 3000 }).expect(200)
  await post(url + '/resume').expect(200)
  await run()
  expect(await get(url)).toMatchObject({ status: 'DOWN', consecutiveFailures: 4 })
  await write(owner, 'patch', url, { expectedStatusCode: 200 }).expect(200)
  await run()
  expect(await get(url)).toMatchObject({ status: 'UP', consecutiveFailures: 0 })
  expect(await Incident.find({ monitorId: monitor._id })).toMatchObject([{ status: 'RESOLVED' }])
})
