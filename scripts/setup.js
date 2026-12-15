import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
if (!existsSync('.env')) {
  writeFileSync(
    '.env',
    readFileSync('.env.example', 'utf8').replace(
      'JWT_SECRET=',
      'JWT_SECRET=' + randomBytes(48).toString('hex'),
    ),
    { flag: 'wx', mode: 0o600 },
  )
  console.log('Created .env with a random local JWT secret.')
} else console.log('Keeping existing .env')
