import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import mongoose from 'mongoose'
import { authorize } from '../middleware/auth.js'
import { ensure, send } from '../utils/http.js'
import * as auth from '../controllers/auth.js'
import * as monitors from '../controllers/monitors.js'
import * as incidents from '../controllers/incidents.js'
import * as reports from '../controllers/reports.js'
function limiter(limit, windowMs) {
  return rateLimit({
    limit,
    windowMs,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: { message: 'Too many requests. Try again later.' } },
  })
}
export function api() {
  const r = Router()
  r.param('id', (req, res, next) => {
    ensure(mongoose.isObjectIdOrHexString(req.params.id), 400, 'Invalid record ID.')
    next()
  })
  r.get('/health', (_req, res) => {
    ensure(mongoose.connection.readyState === 1, 503, 'Database unavailable.')
    send(res, { status: 'ok' })
  })
  const attempts = limiter(20, 15 * 60000)
  r.post('/auth/register', attempts, auth.create)
  r.post('/auth/login', attempts, auth.signIn)
  r.use(authorize)
  r.post('/auth/logout', auth.logout)
  r.get('/auth/me', auth.me)
  r.patch('/users/profile', auth.setProfile)
  r.patch('/users/password', attempts, auth.setPassword)
  r.patch('/users/preferences', auth.setPreferences)
  r.route('/monitors').get(monitors.list).post(limiter(30, 60000), monitors.create)
  r.route('/monitors/:id')
    .get(monitors.get)
    .patch(monitors.mutate('edit'))
    .delete(monitors.mutate('delete'))
  for (const action of ['pause', 'resume'])
    r.post('/monitors/:id/' + action, monitors.mutate(action))
  r.post('/monitors/:id/check', limiter(12, 60000), monitors.check)
  r.get('/monitors/:id/history', monitors.history)
  r.get('/monitors/:id/stats', monitors.stats)
  r.get('/incidents', incidents.list)
  r.get('/incidents/:id', incidents.get)
  r.patch('/incidents/:id/acknowledge', incidents.acknowledge)
  r.post('/incidents/:id/notes', incidents.addNote)
  r.get('/dashboard/stats', reports.stats)
  r.get('/dashboard/activity', reports.activity)
  for (const type of ['uptime', 'response-time', 'incidents'])
    r.get('/analytics/' + type, reports.trend(type))
  return r
}
