import { createHmac } from 'node:crypto'
import pg from 'pg'
import { createHandler } from './app.js'
import { createAuth } from './auth.js'
import { createDatabase } from './database.js'
import { ownAsk, siteAsk } from './providers.js'

const REQUIRED = ['DATABASE_URL', 'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET']
const number = (value, fallback) => (Number(value) > 0 ? Math.floor(Number(value)) : fallback)

/** The hosted app. It answers nothing until every setting is there, so it can never run without login or limits. */
export function createHosted(env) {
  const baseUrl = env.APP_URL || (env.VERCEL_PROJECT_PRODUCTION_URL && `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`)
  const missing = [
    ...(env.ANTHROPIC_API_KEY || env.OPENROUTER_API_KEY ? [] : ['ANTHROPIC_API_KEY or OPENROUTER_API_KEY']),
    ...REQUIRED.filter((key) => !env[key]),
    ...(baseUrl ? [] : ['APP_URL']),
  ]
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
    ask: siteAsk(env, baseUrl),
    askWith: ownAsk(env, baseUrl),
    storeFor: (user) => db.courses(user.id),
    auth: createAuth({
      clientId: env.GOOGLE_CLIENT_ID,
      clientSecret: env.GOOGLE_CLIENT_SECRET,
      // Derived, so there is one secret fewer to manage. Changing the Google secret signs everyone out.
      secret: createHmac('sha256', env.GOOGLE_CLIENT_SECRET).update('socratic-tutor sessions').digest(),
      baseUrl,
      users: db.users,
    }),
    limits: db.limits({ daily: number(env.DAILY_LIMIT, 50), site: number(env.SITE_DAILY_LIMIT, 500) }),
  })
}
