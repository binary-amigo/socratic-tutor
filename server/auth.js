import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { HttpError } from './errors.js'

const GOOGLE = { authorize: 'https://accounts.google.com/o/oauth2/v2/auth', token: 'https://oauth2.googleapis.com/token' }
const SESSION_DAYS = 30

const random = () => randomBytes(32).toString('base64url')
const now = () => Math.floor(Date.now() / 1000)

/** Signed, expiring values, so the server can trust what comes back in a cookie. */
export function createSigner(secret) {
  const mac = (purpose, body) => createHmac('sha256', secret).update(`${purpose}.${body}`).digest()
  return {
    sign(purpose, data, seconds) {
      const body = Buffer.from(JSON.stringify({ ...data, exp: now() + seconds })).toString('base64url')
      return `${body}.${mac(purpose, body).toString('base64url')}`
    },
    verify(purpose, token) {
      const [body, signature] = String(token ?? '').split('.')
      if (!body || !signature) return null
      const given = Buffer.from(signature, 'base64url')
      const expected = mac(purpose, body)
      if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null
      const data = JSON.parse(Buffer.from(body, 'base64url').toString())
      return data.exp > now() ? data : null
    },
  }
}

const cookies = (req) =>
  Object.fromEntries(
    (req.headers.cookie ?? '').split(';').flatMap((pair) => {
      const at = pair.indexOf('=')
      return at > 0 ? [[pair.slice(0, at).trim(), pair.slice(at + 1).trim()]] : []
    }),
  )

/** Google sign-in (authorization code flow with PKCE), then a signed session cookie. */
export function createAuth({ clientId, clientSecret, secret, baseUrl, users, fetch = globalThis.fetch }) {
  const signer = createSigner(secret)
  const { origin, protocol, host } = new URL(baseUrl)
  const secure = protocol === 'https:'
  const SESSION = secure ? '__Host-session' : 'session'
  const FLOW = secure ? '__Host-login' : 'login'
  const redirectUri = `${origin}/api/auth/callback`
  const cookie = (name, value, seconds) => `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${seconds}${secure ? '; Secure' : ''}`
  const go = (res, to, set = []) => res.writeHead(302, { location: to, 'set-cookie': set, 'cache-control': 'no-store' }).end()

  async function identify(code, flow) {
    const res = await fetch(GOOGLE.token, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
        code_verifier: flow.verifier,
      }),
      signal: AbortSignal.timeout(10_000),
    })
    const body = await res.json()
    if (!res.ok) throw new Error(`Google refused the code: ${body.error}`)
    // The token came straight from Google over TLS, so its claims need checking but its signature doesn't.
    const claims = JSON.parse(Buffer.from(body.id_token.split('.')[1], 'base64url').toString())
    const issued = ['https://accounts.google.com', 'accounts.google.com'].includes(claims.iss)
    if (!issued || claims.aud !== clientId || claims.nonce !== flow.nonce || claims.exp < now()) throw new Error('The ID token did not check out')
    return { id: claims.sub, email: claims.email ?? '', name: claims.name || claims.email || 'Learner' }
  }

  return {
    async user(req) {
      const session = signer.verify('session', cookies(req)[SESSION])
      return session ? users.get(session.id) : null
    },
    login(req, res) {
      // Google only knows the main address, so a preview deployment hands over to it.
      if (req.headers.host !== host) return go(res, `${origin}/api/auth/login`)
      const flow = { state: random(), nonce: random(), verifier: random() }
      const to = new URL(GOOGLE.authorize)
      to.search = new URLSearchParams({
        client_id: clientId,
        redirect_uri: redirectUri,
        response_type: 'code',
        scope: 'openid email profile',
        state: flow.state,
        nonce: flow.nonce,
        code_challenge: createHash('sha256').update(flow.verifier).digest('base64url'),
        code_challenge_method: 'S256',
        prompt: 'select_account',
      })
      go(res, to.href, [cookie(FLOW, signer.sign('login', flow, 600), 600)])
    },
    async callback(req, res, params) {
      const clear = cookie(FLOW, '', 0)
      if (params.get('error') === 'access_denied') return go(res, '/', [clear])
      try {
        const flow = signer.verify('login', cookies(req)[FLOW])
        if (!flow || params.get('state') !== flow.state || !params.get('code')) throw new Error('The sign-in expired or did not start here')
        const user = await identify(params.get('code'), flow)
        await users.save(user)
        go(res, '/', [clear, cookie(SESSION, signer.sign('session', { id: user.id }, SESSION_DAYS * 86400), SESSION_DAYS * 86400)])
      } catch (e) {
        console.error('Sign-in failed:', e.message)
        go(res, '/?login=failed', [clear])
      }
    },
    remove: (id) => users.remove(id),
    signOutHeader: () => ({ 'set-cookie': cookie(SESSION, '', 0) }),
  }
}

export const mustSignIn = () => new HttpError(401, 'Sign in to continue.')
