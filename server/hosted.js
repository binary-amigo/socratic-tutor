import pg from 'pg'
import { createHandler } from './app.js'
import { createAuth } from './auth.js'
import { createAsk } from './claude.js'
import { createDatabase } from './database.js'

const REQUIRED = ['ANTHROPIC_API_KEY', 'DATABASE_URL', 'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'SESSION_SECRET']
const number = (value, fallback) => (Number(value) > 0 ? Math.floor(Number(value)) : fallback)

/** The hosted app. It answers nothing until every setting is there, so it can never run without login or limits. */
export function createHosted(env) {
  const baseUrl = env.APP_URL || (env.VERCEL_PROJECT_PRODUCTION_URL && `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`)
  const missing = [...REQUIRED.filter((key) => !env[key]), ...(baseUrl ? [] : ['APP_URL'])]
  if (env.SESSION_SECRET && env.SESSION_SECRET.length < 32) missing.push('a SESSION_SECRET of 32 characters or more')
  if (missing.length) {
    return (req, res) => {
      res.writeHead(503, { 'content-type': 'application/json', 'cache-control': 'no-store' })
      res.end(JSON.stringify({ error: `This site isn’t set up yet. Still missing: ${missing.join(', ')}.` }))
    }
  }

  const pool = new pg.Pool({ connectionString: env.DATABASE_URL, max: 3, idleTimeoutMillis: 5_000, connectionTimeoutMillis: 10_000 })
  pool.on('error', (e) => console.error('Idle database connection dropped:', e.message))
  const db = createDatabase(pool)
  return createHandler({
    ask: createAsk({ apiKey: env.ANTHROPIC_API_KEY, model: env.CLAUDE_MODEL || undefined }),
    storeFor: (user) => db.courses(user.id),
    auth: createAuth({
      clientId: env.GOOGLE_CLIENT_ID,
      clientSecret: env.GOOGLE_CLIENT_SECRET,
      secret: env.SESSION_SECRET,
      baseUrl,
      users: db.users,
    }),
    limits: db.limits({ daily: number(env.DAILY_LIMIT, 50), site: number(env.SITE_DAILY_LIMIT, 500) }),
  })
}
