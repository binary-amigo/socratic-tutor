// The local server: one person, no login, courses in data/. The hosted app starts in api/index.js.
import { createServer } from 'node:http'
import { fileURLToPath } from 'node:url'
import { createHandler, staticPage } from './app.js'
import { siteAsk } from './providers.js'
import { createStore } from './store.js'

const path = (p) => fileURLToPath(new URL(p, import.meta.url))
const port = Number(process.env.PORT) || 3000
const store = createStore(path('../data'))
const vite = process.argv.includes('--dev')
  ? await (await import('vite')).createServer({ root: path('..'), server: { middlewareMode: true } })
  : null

if (!process.env.ANTHROPIC_API_KEY && !process.env.OPENROUTER_API_KEY)
  console.warn('No API key. Copy .env.example to .env and add ANTHROPIC_API_KEY or OPENROUTER_API_KEY.')

const handler = createHandler({
  ask: siteAsk(process.env),
  storeFor: () => store,
  page: vite ? (req, res) => vite.middlewares(req, res) : staticPage(path('../dist')),
})

// There is no login here, so only this computer can connect.
createServer(handler).listen(port, '127.0.0.1', () => console.log(`Socratic tutor is at http://localhost:${port}`))
