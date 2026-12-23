# MyWay

GHCI hackathon prototype: teachers turn a textbook photo or preset chapter into three look-alike
learning pathways, with visuals, audio and exit tickets, in English, Tamil and Hindi.

- Product and engineering rules: `.claude/skills/myway/SKILL.md` (read it before any feature work).
- Plan, milestones and acceptance criteria: `docs/implementation-plan.md`.

## Commands (run from the repository root)

| Task | Command |
|---|---|
| First-time setup (backend venv + frontend packages) | `npm run setup` |
| Run the backend (http://localhost:8000) | `npm run dev:backend` |
| Run the frontend (http://localhost:5173, proxies `/api` to the backend) | `npm run dev:frontend` |
| Lint and type-check everything | `npm run lint` |
| Run all tests | `npm test` |
| Auto-format backend code | `npm run format` |

Backend only: `cd backend` then `.venv/Scripts/python -m pytest` (Windows) or `.venv/bin/python -m pytest`.

## Layout

- `backend/`: FastAPI on Python 3.12. `app/api/routes` → `app/services` → `app/providers` → `app/storage`. Tests in `backend/tests`.
- `frontend/`: React, TypeScript and Vite. All backend calls go through `src/api/`. Teacher and student screens live under `src/features/`.
- `scripts/backend.mjs`: cross-platform backend tasks used by the npm scripts.

## Rules for this repo

- Do not commit or push without the user's confirmation.
- Free and open-source models only; no paid APIs (SKILL.md section 5).
- Tests never call live models: use the fake provider and fixtures.
- Backend packages: add to `backend/pyproject.toml`, install, then regenerate `backend/requirements.lock` with `pip freeze --exclude-editable` from a clean environment.
- Only fictional student data, ever.
