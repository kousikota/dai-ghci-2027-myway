# MyWay

**Learn your way, grow your way.** A GHCI hackathon project by team BeyondBarriers.

MyWay turns one textbook page, blackboard photo or preset chapter into three learning pathways for
Grade 3-6 classrooms in India (Samacheer Kalvi and NCERT; English, Tamil and Hindi):

- **Curiosity Booster:** deeper ideas and stretch questions.
- **Scaffolded Learning:** small steps with local, everyday examples.
- **Accessible Learning:** easier reading, syllable guides and audio support.

Printed handouts look identical except for a small corner symbol, so no child is singled out.
Teachers review everything before it is printed or published to students. MyWay is built on free
and open-source models.

Status: early development. See [the implementation plan](docs/implementation-plan.md).

## Prerequisites

- Python 3.12. On Windows, the `py` launcher must list it: `py -0`.
- Node.js 20.19 or later, and npm.

## Setup

```bash
npm run setup          # creates backend/.venv and installs frontend packages
cp backend/.env.example backend/.env   # optional; defaults work for development
npm run seed           # creates the demo accounts below (npm run seed:reset starts over)
```

### Demo accounts

Fictional demo data only. These passwords are public on purpose. A teacher can add more students under "Manage students" (the last icon on the left), and anyone signed in can change their own password from the account menu (the round button at the top right). If you change a demo password, `npm run seed:reset` puts the ones below back (it also removes added students).

| Who | Sign in with | Password |
|---|---|---|
| Teacher (classes 3A, 4A, 4B, 5A and 6B) | `teacher@myway.demo` | `teach-demo-2027` |
| Student, class 3A | `3A5` | `lotus63` |
| Student, class 3A | `3A12` | `panda29` |
| Student, class 4A | `4A7` | `mango42` |
| Student, class 4A (has a name, with recorded consent) | `4A24` | `kite17` |
| Student, class 4B | `4B3` | `pearl84` |
| Student, class 4B | `4B15` | `comet26` |
| Student, class 5A | `5A9` | `maple47` |
| Student, class 5A | `5A21` | `robin35` |
| Student, class 6B | `6B3` | `river58` |
| Student, class 6B | `6B17` | `tiger31` |

## Run

```bash
npm run dev            # starts the API (port 8000) and the app (port 5173) together
```

Open http://localhost:5173. Ctrl+C stops both. The app needs the API running: without it,
pages load but sign-in fails and the footer says "Cannot reach the MyWay server".

To run them separately (for example to restart only one), use `npm run dev:backend` and
`npm run dev:frontend` in two terminals. API docs are at http://localhost:8000/docs.

## Check

```bash
npm run lint
npm test
```

## Repository layout

| Path | What it is |
|---|---|
| `backend/` | FastAPI API (Python) |
| `frontend/` | React and TypeScript app |
| `docs/` | Implementation plan |
| `.claude/skills/myway/` | Product rules, content standard and a prototype worksheet builder |
