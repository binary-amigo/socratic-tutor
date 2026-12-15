import { readFileSync } from 'node:fs'
import Anthropic from '@anthropic-ai/sdk'
import { HttpError } from './errors.js'
import { RULES } from './rules.js'

const SKILL = readFileSync(new URL('../skill/SKILL.md', import.meta.url), 'utf8')

/** Returns ask(task, schema): sends one task to Claude and resolves the parsed JSON. */
export function createAsk({ apiKey = process.env.ANTHROPIC_API_KEY, model = process.env.CLAUDE_MODEL || 'claude-sonnet-5-5' } = {}) {
  const client = apiKey ? new Anthropic({ apiKey, timeout: 50_000, maxRetries: 1 }) : null

  return async function ask(task, schema) {
    if (!client) throw new HttpError(503, 'No API key. Set ANTHROPIC_API_KEY, then restart.')
    let res
    try {
      res = await client.messages.create({
        model,
        max_tokens: 8000,
        system: `${SKILL}\n\n=====\n${RULES}`,
        messages: [{ role: 'user', content: task }],
        output_config: { effort: 'medium', format: { type: 'json_schema', schema } },
      })
    } catch (e) {
      console.error('Claude request failed:', e.status ?? '', e.message)
      if (e.status === 401) throw new HttpError(502, 'Anthropic rejected the API key. Check ANTHROPIC_API_KEY.')
      if (e.status === 429) throw new HttpError(429, 'The Anthropic rate limit was hit. Wait a little, then try again.')
      throw new HttpError(502, 'Claude could not be reached. Try again, and check the server log if it keeps failing.')
    }
    const text = res.content.filter((b) => b.type === 'text').map((b) => b.text).join('')
    try {
      return JSON.parse(text)
    } catch {
      console.error('Unreadable reply, stop_reason:', res.stop_reason)
      throw new HttpError(502, 'Claude’s reply came back incomplete. Try again.')
    }
  }
}
