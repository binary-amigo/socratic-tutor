# Socratic tutor

A web app that teaches a topic by asking one question at a time. It runs Jane Street's open-source [socratic-tutor skill](https://github.com/janestreet/agent_skills), with Claude as the tutor, React on the front and Node on the back.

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
| `server/app.js` | HTTP API and static files |
| `src/` | The React app: Tailwind CSS, Radix UI, Motion and Lucide icons |
| `src/components/ui/` | Buttons, dialogs, menus and other shared controls |
| `data/` | Your courses, one JSON file each. Not committed. |

The server has no login, so it only accepts connections from your own computer. Add authentication before you host it anywhere.

## Credits

The skill is © Jane Street Group, LLC, under the MIT license in `skill/LICENSE.md`. This app is independent and not made by Jane Street.
