import './setup.js'
import { database } from './mongo.js'
import { config } from '../server/src/config/env.js'
import { start } from '../server/src/server.js'
import { ApiError } from '../server/src/utils/http.js'
import http from 'node:http'
import { randomBytes } from 'node:crypto'
import { spawn } from 'node:child_process'
const demo = process.argv.includes('--demo')
const env = config()
if (env.NODE_ENV !== 'development') throw new Error('Local development only')
const mongo = await database(demo ? undefined : '.data/mongo')
env.MONGODB_URI = mongo.getUri(demo ? 'sandbox' : 'incidentpulse')
let fixture, resolve
if (demo) {
  env.SMTP_HOST = ''
  env.JWT_SECRET = randomBytes(48).toString('hex')
  fixture = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/plain' })
    res.end('Healthy')
  })
  await new Promise((ok) => fixture.listen(0, '127.0.0.1', ok))
  // A test-only adapter. Never forward a user-controlled host, port, path or query.
  resolve = async (raw) => {
    if (raw !== 'https://demo.test/health')
      throw new ApiError(400, 'Demo accepts only https://demo.test/health')
    return {
      url: new URL('http://127.0.0.1:' + fixture.address().port + '/health'),
      family: 4,
      address: '127.0.0.1',
    }
  }
  console.log(
    'Isolated demo. Monitor https://demo.test/health and expect 201 to force failures. Set 200 to recover.',
  )
}
const close = await start(env, resolve, '127.0.0.1')
const port = new URL(env.CLIENT_URL).port || '5173'
const vite = spawn(process.execPath, ['../node_modules/vite/bin/vite.js', '--port', port], {
  cwd: 'client',
  env: { ...process.env, VITE_DEMO: demo ? '1' : '0', VITE_API_URL: '/api' },
  stdio: 'inherit',
})
let closing = false
async function stop() {
  if (closing) return
  closing = true
  vite.kill()
  await close()
  fixture?.close()
  await mongo.stop({ doCleanup: demo, force: false })
}
vite.once('exit', (code) => {
  // An occupied Vite port must also fail the parent npm command.
  if (!closing && code) process.exitCode = code
  return stop()
})
process.once('SIGINT', stop)
process.once('SIGTERM', stop)
