# Socratic tutor

A web app that teaches a topic by asking one question at a time. It runs Jane Street's open-source [socratic-tutor skill](https://github.com/janestreet/agent_skills), with Claude as the tutor, React on the front and Node on the back. Run it just for yourself, or host it on Vercel with Google sign-in.

## Run it

You need Node 22.9 or newer and an [Anthropic API key](https://platform.claude.com). API usage is billed to that key.

```bash
npm install
cp .env.example .env   # then add your key
npm run dev            # http://localhost:3000
```

For the built version, run `npm run build` and then `npm start`. `npm test` runs the tests without calling Claude.

## How it works

1. A diagnostic of 3 to 5 questions places you on each subskill, from 0 to 5.
2. You work through the subskills one question at a time, with surprise reviews of earlier ones.
3. When every subskill is at the target, a final assessment covers all of them plus one combined problem.

Claude grades each answer, but `server/levels.js` decides what happens to your level:

- Going up takes two passed answers, at least one from recall.
- Level 5 also takes an edge case and an explanation good enough to teach from.
- Failing a surprise review costs a level.

## Where things are

| Path | What it does |
| --- | --- |
| `skill/SKILL.md` | The skill, unmodified. Edit it to change how the tutor teaches. |
| `server/tutor.js` | Course phases and the task sent to Claude on each turn |
| `server/levels.js` | Level and review rules |
| `server/claude.js` | The Claude API call |
| `server/app.js` | The HTTP API, shared by both ways of running it |
| `server/index.js`, `server/store.js` | Local: no login, courses in JSON files |
| `server/hosted.js`, `server/auth.js`, `server/database.js` | Hosted: settings, Google sign-in, Postgres and daily limits |
| `api/index.js`, `vercel.json` | The Vercel entry point |
| `src/` | The React app: Tailwind CSS, Radix UI, Motion and Lucide icons |
| `src/components/ui/` | Buttons, dialogs, menus and other shared controls |
| `data/` | Your local courses, one JSON file each. Not committed. |

The local server has no login, so it only accepts connections from your own computer.

## Host it on Vercel

The API answers nothing until all of these are set in the Vercel project, so it can't run without login or limits.

1. **Database:** in the project's Storage tab, add Neon. It sets `DATABASE_URL`, and the tables are created on the first request.
2. **Google sign-in:** in [Google Cloud](https://console.cloud.google.com/auth/clients), create an OAuth client of type "Web application". Its redirect URI is your address plus `/api/auth/callback`. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
3. **Session secret:** set `SESSION_SECRET` to the output of `openssl rand -base64 32`.
4. **Claude:** set `ANTHROPIC_API_KEY`. Set a monthly spend limit on that key's workspace too.
5. Redeploy.

| Optional setting | Default | What it does |
| --- | --- | --- |
| `DAILY_LIMIT` | 50 | Claude requests a day for each person |
| `SITE_DAILY_LIMIT` | 500 | Claude requests a day for everyone together |
| `CLAUDE_MODEL` | `claude-sonnet-5-5` | The model that teaches and grades |
| `APP_URL` | The Vercel production address | Your own domain, such as `https://example.com` |

Sign-in works on the production address only. Preview deployments send people there.

## Credits

The skill is © Jane Street Group, LLC, under the MIT license in `skill/LICENSE.md`. This app is independent and not made by Jane Street.
