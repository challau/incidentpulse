import mongoose from 'mongoose'
import { HealthCheck } from '../models/index.js'
mongoose.set('bufferCommands', false)
export async function connect(env) {
  await mongoose.connect(env.MONGODB_URI, {
    serverSelectionTimeoutMS: 5000,
    autoCreate: false,
    autoIndex: false,
  })
  const db = mongoose.connection.db
  const hello = await db.admin().command({ hello: 1 })
  if (!hello.setName && hello.msg !== 'isdbgrid')
    throw new Error('MongoDB must support transactions. Use a replica set or Atlas.')
  await Promise.all(Object.values(mongoose.models).map((m) => m.createIndexes()))
  const expireAfterSeconds = env.HEALTH_CHECK_RETENTION_DAYS * 86400
  const collection = HealthCheck.collection
  const old = (await collection.indexes()).find((i) => i.name === 'check_retention')
  if (!old)
    await collection.createIndex({ checkedAt: 1 }, { name: 'check_retention', expireAfterSeconds })
  else if (old.expireAfterSeconds !== expireAfterSeconds)
    await db.command({ collMod: collection.name, index: { name: old.name, expireAfterSeconds } })
}
