import { fileURLToPath } from 'node:url'
import { createApp } from './app.js'
import { createAsk } from './claude.js'
import { createStore } from './store.js'

const path = (p) => fileURLToPath(new URL(p, import.meta.url))
const port = Number(process.env.PORT) || 3000
const vite = process.argv.includes('--dev')
  ? await (await import('vite')).createServer({ root: path('..'), server: { middlewareMode: true } })
  : null

if (!process.env.ANTHROPIC_API_KEY) console.warn('ANTHROPIC_API_KEY is not set. Copy .env.example to .env and add your key.')

// There is no login, so only this computer can connect.
createApp({ ask: createAsk(), store: createStore(path('../data')), dist: path('../dist'), vite }).listen(port, '127.0.0.1', () =>
  console.log(`Socratic tutor is at http://localhost:${port}`),
)
