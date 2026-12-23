# MyWay

GHCI hackathon prototype: teachers turn a textbook photo or preset chapter into three look-alike
learning pathways, with visuals, audio and exit tickets, in English, Tamil and Hindi.

- Product and engineering rules: `.claude/skills/myway/SKILL.md` (read it before any feature work).
- Plan, milestones and acceptance criteria: `docs/implementation-plan.md`.

## Commands (run from the repository root)

| Task | Command |
|---|---|
| First-time setup (backend venv + frontend packages) | `npm run setup` |
| Create the demo accounts (`seed:reset` to start over) | `npm run seed` |
| Run backend and frontend together (Ctrl+C stops both) | `npm run dev` |
| Run the backend (http://localhost:8000) | `npm run dev:backend` |
| Run the frontend (http://localhost:5173, proxies `/api` to the backend) | `npm run dev:frontend` |
| Lint and type-check everything | `npm run lint` |
| Run all tests | `npm test` |
| Auto-format backend code | `npm run format` |

Backend only: `cd backend` then `.venv/Scripts/python -m pytest` (Windows) or `.venv/bin/python -m pytest`.

## Layout

- `backend/`: FastAPI on Python 3.12. `app/api/routes` → `app/services` → `app/providers` → `app/storage`. Tests in `backend/tests`.
  - The app is built by `create_app()`; run it with `uvicorn --factory app.main:create_app`. There is deliberately no module-level `app`, so importing it never opens the real database.
  - Tests get a fresh in-memory database per test via the `app`, `client` and `db` fixtures in `tests/conftest.py`.
  - Sign-in: `app/auth/` (usernames, Argon2 passwords, cookie sessions); route guards `CurrentTeacher` / `CurrentStudent` in `app/api/deps.py`.
- `frontend/`: React, TypeScript and Vite. All backend calls go through `src/api/`. Teacher and student screens live under `src/features/`.
  - Look and feel is design direction D, "Jungle Trail": colours and shared styles as CSS variables in `src/styles/global.css`, fonts bundled in `src/main.tsx`, SVG drawings in `src/components/illustrations.tsx`. Mockup: https://claude.ai/artifact/HHxz5rKWcxKegkM1jxow4x
- `scripts/backend.mjs`: cross-platform backend tasks used by the npm scripts.

## Rules for this repo

- Do not commit or push without the user's confirmation.
- Free and open-source models only; no paid APIs (SKILL.md section 5).
- Tests never call live models: use the fake provider and fixtures.
- Backend packages: add to `backend/pyproject.toml`, install, then regenerate `backend/requirements.lock` with `pip freeze --exclude-editable` from a clean environment.
- Only fictional student data, ever.
