import { SYSTEM } from './claude.js'
import { HttpError } from './errors.js'

const ENDPOINT = 'https://openrouter.ai/api/v1/chat/completions'
export const DEFAULT_OPENROUTER_MODEL = 'openrouter/free'

/** Models often wrap JSON in a code fence or a sentence, even when asked not to. Take the object out. */
export function readJson(text) {
  const trimmed = text.trim().replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/, '$1')
  try {
    return JSON.parse(trimmed)
  } catch {}
  const start = trimmed.indexOf('{')
  const end = trimmed.lastIndexOf('}')
  if (start >= 0 && end > start) return JSON.parse(trimmed.slice(start, end + 1))
  throw new SyntaxError('No JSON object in the reply')
}

/**
 * Returns ask(task, schema) like createAsk does, but through OpenRouter, so any model there can teach:
 * Claude, or open models such as Llama, Qwen and DeepSeek.
 * Only providers that can follow a JSON schema are used, so a model that can't is refused rather than guessed at.
 */
export function createOpenRouterAsk({ apiKey, model = DEFAULT_OPENROUTER_MODEL, own = false, referer, fetch = globalThis.fetch }) {
  const whose = own ? 'your OpenRouter key' : 'the OpenRouter key'

  return async function ask(task, schema) {
    if (!apiKey) throw new HttpError(503, 'No API key. Set OPENROUTER_API_KEY, then restart.')
    let res, body
    try {
      res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${apiKey}`,
          'content-type': 'application/json',
          ...(referer && { 'HTTP-Referer': referer }),
          'X-OpenRouter-Title': 'Socratic tutor',
        },
        body: JSON.stringify({
          model,
          max_tokens: 8000,
          messages: [
            { role: 'system', content: SYSTEM },
            { role: 'user', content: task },
          ],
          response_format: { type: 'json_schema', json_schema: { name: 'reply', strict: true, schema } },
          provider: { require_parameters: true },
        }),
        signal: AbortSignal.timeout(90_000),
      })
      body = await res.json().catch(() => null)
    } catch (e) {
      console.error('OpenRouter request failed:', e.message)
      throw new HttpError(502, 'The model could not be reached. Try again, and check the server log if it keeps failing.')
    }

    if (!res.ok || body?.error) {
      const status = body?.error?.code ?? res.status
      console.error(`OpenRouter request failed${own ? ' (learner’s own key)' : ''}:`, status, body?.error?.message ?? '')
      if (status === 401 || status === 403) throw new HttpError(own ? 400 : 502, `OpenRouter rejected ${whose}.${own ? ' Check it under Your API key in the account menu.' : ' Check OPENROUTER_API_KEY.'}`)
      if (status === 402) throw new HttpError(own ? 400 : 502, `${own ? 'Your' : 'The site’s'} OpenRouter account is out of credits.`)
      if (status === 429) throw new HttpError(429, 'The model is busy or rate-limited right now. Wait a little, then try again.')
      if (status === 404 || status === 400)
        throw new HttpError(400, `The model “${model}” isn’t available on OpenRouter with structured answers. Pick another one.`)
      throw new HttpError(502, 'The model could not answer. Try again in a moment.')
    }

    const text = body?.choices?.[0]?.message?.content ?? ''
    try {
      return readJson(text)
    } catch {
      console.error('Unreadable reply from', model, 'finish_reason:', body?.choices?.[0]?.finish_reason)
      throw new HttpError(502, 'The model’s reply came back incomplete. Try again.')
    }
  }
}
