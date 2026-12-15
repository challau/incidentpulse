import jwt from 'jsonwebtoken'
import { User } from '../models/index.js'
import { ApiError, ensure } from '../utils/http.js'
const cookie = 'pulse_session'
function options(env) {
  return { httpOnly: true, secure: env.NODE_ENV === 'production', sameSite: 'lax', path: '/api' }
}
export function issue(res, user) {
  const env = res.app.locals.env
  const token = jwt.sign({ version: user.tokenVersion }, env.JWT_SECRET, {
    algorithm: 'HS256',
    subject: String(user._id),
    expiresIn: env.JWT_EXPIRES_IN,
  })
  res.cookie(cookie, token, { ...options(env), expires: new Date(jwt.decode(token).exp * 1000) })
}
export function clear(res) {
  res.clearCookie(cookie, options(res.app.locals.env))
}
export async function authorize(req, res, next) {
  let payload
  try {
    payload = jwt.verify(req.cookies[cookie], req.app.locals.env.JWT_SECRET, {
      algorithms: ['HS256'],
    })
  } catch {
    // A delayed 401 must not clear a cookie issued by a newer login.
    throw new ApiError(401, 'Please sign in again.')
  }
  req.user = await User.findOne({ _id: payload.sub, tokenVersion: payload.version })
  ensure(req.user, 401, 'Your session has expired.')
  next()
}
// A form cannot set this header. Cross-origin scripts must first pass CORS.
export function csrf(req, _res, next) {
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    ensure(
      req.get('X-IncidentPulse') === '1' && req.get('Origin') === req.app.locals.env.CLIENT_URL,
      403,
      'Request origin could not be verified.',
    )
  }
  next()
}
