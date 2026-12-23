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
```

## Run

In two terminals:

```bash
npm run dev:backend    # API on http://localhost:8000 (docs at /docs)
npm run dev:frontend   # app on http://localhost:5173
```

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
