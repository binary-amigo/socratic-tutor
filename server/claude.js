import { readFileSync } from 'node:fs'
import Anthropic from '@anthropic-ai/sdk'
import { HttpError } from './errors.js'
import { RULES } from './rules.js'

const SKILL = readFileSync(new URL('../skill/SKILL.md', import.meta.url), 'utf8')

/** What an API key a person pastes in looks like. Anything else is turned away before it reaches Anthropic. */
export const OWN_KEY = /^sk-ant-[A-Za-z0-9_-]{20,300}$/

/**
 * Returns ask(task, schema): sends one task to Claude and resolves the parsed JSON.
 * own: true when the key belongs to the learner, so errors talk about their key, not the server's.
 */
export function createAsk({ apiKey = process.env.ANTHROPIC_API_KEY, model = process.env.CLAUDE_MODEL || 'claude-sonnet-5-5', own = false } = {}) {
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
      console.error(`Claude request failed${own ? ' (learner’s own key)' : ''}:`, e.status ?? '', e.message)
      if (own) {
        if (e.status === 401 || e.status === 403) throw new HttpError(400, 'Anthropic rejected your API key. Check it under Your API key in the account menu.')
        if (e.status === 400 && /credit/i.test(e.message)) throw new HttpError(400, 'Your Anthropic account is out of credits. Add some, or remove your key to use the free questions.')
        if (e.status === 429) throw new HttpError(429, 'Your API key hit its Anthropic rate limit. Wait a little, then try again.')
      }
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
