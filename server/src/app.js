import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import cookieParser from 'cookie-parser'
import { api } from './routes/api.js'
import { errors, ApiError } from './utils/http.js'
import { csrf } from './middleware/auth.js'
import { destinationPolicy } from './services/destination.js'
import { makeProbe } from './services/probe.js'
import { createEngine } from './services/monitoring.service.js'
export function createApp(env, resolve = destinationPolicy(env.MONITOR_ALLOWED_HOSTS)) {
  const app = express()
  if (env.TRUST_PROXY_HOPS) app.set('trust proxy', env.TRUST_PROXY_HOPS)
  app.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store')
    next()
  })
  Object.assign(app.locals, { env, resolve, engine: createEngine(makeProbe(resolve)) })
  app.use(
    helmet(),
    cors({ origin: env.CLIENT_URL, credentials: true }),
    csrf,
    express.json({ limit: '16kb' }),
    cookieParser(),
  )
  app.use('/api', api())
  app.use(() => {
    throw new ApiError(404, 'Endpoint not found.')
  })
  app.use(errors)
  return app
}
