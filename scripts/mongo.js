import { MongoMemoryReplSet, MongoMemoryServer } from 'mongodb-memory-server-core'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import mongoose from 'mongoose'
import { setTimeout as delay } from 'node:timers/promises'
const binary = { version: '8.2.6' }
export async function database(dbPath, port = 27127) {
  if (!dbPath)
    return MongoMemoryReplSet.create({ binary, replSet: { count: 1, storageEngine: 'wiredTiger' } })
  // Keep the same server address and let an existing replica set elect itself.
  // Reconfiguring an already initialized set can race MongoDB's startup recovery.
  mkdirSync(dbPath, { recursive: true })
  const server = await MongoMemoryServer.create({
    binary,
    instance: {
      dbPath: resolve(dbPath),
      port: port || undefined,
      portGeneration: !port,
      replSet: 'pulse',
      storageEngine: 'wiredTiger',
    },
  })
  const client = new mongoose.mongo.MongoClient(server.getUri(), {
    directConnection: true,
    serverSelectionTimeoutMS: 5000,
  })
  try {
    const admin = client.db('admin')
    const host = new URL(server.getUri()).host
    try {
      await admin.command({ replSetInitiate: { _id: 'pulse', members: [{ _id: 0, host }] } })
    } catch (e) {
      if (e.codeName !== 'AlreadyInitialized') throw e
    }
    for (let attempt = 0; attempt < 150; attempt++) {
      if ((await admin.command({ hello: 1 })).isWritablePrimary) return server
      await delay(100)
    }
    throw new Error('Local MongoDB did not elect a primary on ' + host)
  } catch (error) {
    await server.stop({ doCleanup: false })
    throw error
  } finally {
    await client.close()
  }
}
