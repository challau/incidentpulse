import bcrypt from 'bcrypt'
import { User } from '../models/index.js'
import {
  register,
  login,
  changePassword,
  preferences,
  profile,
} from '../../../shared/validation.js'
import { ensure, send } from '../utils/http.js'
import { clear, issue } from '../middleware/auth.js'
function publicUser({ _id, name, email, emailNotificationsEnabled }) {
  return { _id, name, email, emailNotificationsEnabled }
}
export async function create(req, res) {
  const { email, password, name } = register.parse(req.body)
  const user = await User.create({ email, name, passwordHash: await bcrypt.hash(password, 12) })
  issue(res, user)
  send(res, publicUser(user), 201)
}
export async function signIn(req, res) {
  const { email, password } = login.parse(req.body)
  const user = await User.findOne({ email }).select('+passwordHash')
  ensure(
    user && (await bcrypt.compare(password, user.passwordHash)),
    401,
    'Incorrect email or password.',
  )
  issue(res, user)
  send(res, publicUser(user))
}
export async function logout(req, res) {
  const result = await User.updateOne(
    { _id: req.user.id, tokenVersion: req.user.tokenVersion },
    { $inc: { tokenVersion: 1 } },
  )
  ensure(result.matchedCount, 409, 'Session changed. Reload before signing out.')
  clear(res)
  res.sendStatus(204)
}
export function me(req, res) {
  send(res, publicUser(req.user))
}
export const update = (schema) => async (req, res) => {
  Object.assign(req.user, schema.parse(req.body))
  await req.user.save()
  me(req, res)
}
export const setProfile = update(profile)
export const setPreferences = update(preferences)
export async function setPassword(req, res) {
  const { currentPassword, password } = changePassword.parse(req.body)
  const user = await User.findById(req.user.id).select('+passwordHash')
  ensure(
    await bcrypt.compare(currentPassword, user.passwordHash),
    400,
    'Current password is incorrect.',
  )
  const changed = await User.findOneAndUpdate(
    { _id: user.id, tokenVersion: req.user.tokenVersion },
    { $set: { passwordHash: await bcrypt.hash(password, 12) }, $inc: { tokenVersion: 1 } },
    { returnDocument: 'after' },
  )
  ensure(changed, 409, 'Session changed. Sign in again.')
  issue(res, changed)
  send(res, publicUser(changed))
}

