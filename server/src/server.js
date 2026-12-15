import mongoose from 'mongoose'
import { config } from './config/env.js'
import { connect } from './config/db.js'
import { createApp } from './app.js'
import { startJobs } from './jobs/monitoring.job.js'
import { createMailer } from './services/notification.service.js'
import { pathToFileURL } from 'node:url'
export async function start(env, resolve, host) {
  await connect(env)
  const app = createApp(env, resolve)
  const mailer = createMailer(env)
  await mailer.recover()
  const server = app.listen(env.PORT, host)
  await new Promise((ok, fail) => server.once('listening', ok).once('error', fail))
  const stop = startJobs(app.locals.engine, mailer)
  console.log('IncidentPulse API and scheduler ready on port', env.PORT)
  return async () => {
    const closed = new Promise((ok) => server.close(ok))
    await Promise.all([closed, stop()])
    await mongoose.disconnect()
  }
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const close = await start(config())
    for (const signal of ['SIGTERM', 'SIGINT']) process.once(signal, close)
  } catch (err) {
    console.error('Could not start API.', err.name === 'Error' ? err.message : err.name)
    process.exit(1)
  }
}
