import { createAsk } from './claude.js'
import { HttpError } from './errors.js'
import { createOpenRouterAsk, DEFAULT_OPENROUTER_MODEL } from './openrouter.js'

/** What the keys people paste in look like. Anything else is turned away before it leaves the server. */
const KEYS = { anthropic: /^sk-ant-[A-Za-z0-9_-]{20,300}$/, openrouter: /^sk-or-[A-Za-z0-9_-]{20,300}$/ }
/** An OpenRouter model slug: maker/model, sometimes with a :free or other suffix. */
const MODEL = /^[A-Za-z0-9._-]+\/[A-Za-z0-9._:-]+$/

export const keyProvider = (key) => Object.keys(KEYS).find((p) => KEYS[p].test(key)) ?? null

/**
 * The site's own model. OPENROUTER_API_KEY wins when it is set, so open models can run the free questions;
 * otherwise ANTHROPIC_API_KEY talks to Claude directly.
 */
export function siteAsk(env, referer) {
  if (env.OPENROUTER_API_KEY)
    return createOpenRouterAsk({ apiKey: env.OPENROUTER_API_KEY, model: env.OPENROUTER_MODEL || DEFAULT_OPENROUTER_MODEL, referer })
  return createAsk({ apiKey: env.ANTHROPIC_API_KEY, model: env.CLAUDE_MODEL || undefined })
}

/** A learner's own key: an Anthropic key runs Claude, an OpenRouter key runs the model they picked. */
export function ownAsk(env, referer) {
  return (key, model) => {
    const provider = keyProvider(key)
    if (!provider) throw new HttpError(400, 'That doesn’t look like an API key. Anthropic keys start with sk-ant-, OpenRouter keys with sk-or-.')
    if (provider === 'anthropic') return createAsk({ apiKey: key, model: env.CLAUDE_MODEL || undefined, own: true })
    if (model && !MODEL.test(model)) throw new HttpError(400, 'That model name doesn’t look right. Copy it from openrouter.ai/models. It looks like maker/model-name.')
    return createOpenRouterAsk({ apiKey: key, model: model || env.OPENROUTER_MODEL || DEFAULT_OPENROUTER_MODEL, own: true, referer })
  }
}
