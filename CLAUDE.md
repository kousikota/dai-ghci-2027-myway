# MyWay

GHCI hackathon prototype: teachers turn a textbook photo or preset chapter into three look-alike
learning pathways, with visuals, audio and exit tickets, in English, Tamil and Hindi.

- Product and engineering rules: `.claude/skills/myway/SKILL.md` (read it before any feature work).
- Plan, milestones and acceptance criteria: `docs/implementation-plan.md`.

## Commands (run from the repository root)

| Task | Command |
|---|---|
| First-time setup (backend venv, frontend packages, demo accounts) | `npm run setup` |
| Create the demo accounts again (`seed:reset` to start over) | `npm run seed` |
| Download the NCERT chapters once (slow; run again to resume; `-- --class 4` for one class) | `npm run textbooks` |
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
  - Lessons: the pack schema is `app/schemas/pack.py` (same JSON shape as the skill's `example-spec.json`); checks in `app/services/validation.py`; the journey (create, generate, edit, approve, publish, stop sharing, answer, results) in `app/services/lessons.py`. Publishing approves the lesson; the student's view of a topic is built there with the answers removed.
  - AI providers: interfaces in `app/providers/base.py`, chosen by settings in `app/providers/__init__.py`. Only the fake providers exist: the prototype runs no AI model of its own (the team laptop is an office machine).
  - Ready-made packs: the demo's AI content is made ahead of time with Claude Code and the `myway` skill, saved as `backend/data/packs/<chapter id>.<language>.json` (gitignored, adapted from copyright books), and used by Generate (`app/services/pack_library.py`). `MYWAY_READY_MADE_ONLY=true` refuses lessons without one.
  - Sample packs: `app/library/sample_packs/` holds real lessons for four Samacheer Kalvi sample chapters, each in English, Tamil and Hindi (`<chapter id>.<language>.json`). The Tamil and Hindi ones still need a native speaker's read. They are committed, because those chapters' texts are the team's own writing, so a fresh clone has real content. They are looked up after `backend/data/packs` (`MYWAY_SAMPLE_PACKS_DIR`; `_packs_dirs` in `app/api/routes/lessons.py`), so the team's own pack for a chapter wins. Only packs written from the team's own texts go here, never one adapted from a textbook; `tests/unit/test_sample_packs.py` checks each one.
  - Parts: a lesson teaches one part of a chapter, about one class period, not the whole chapter. A chapter can have several prepared lessons: part 1 is `<chapter id>.<language>.json`, parts 2 to 9 are `<chapter id>.<part>.<language>.json`. Each pack's `meta.part` (a short name) and `meta.covers` (one line) tell the teacher what it teaches; a lesson is titled "Chapter: part" and remembers its part in `lessons.chapter_part`. Those names are English, for the teacher; a Tamil or Hindi pack also carries `meta.chapter` and its own `meta.title`, which are what students see.
  - Known photos: the demo's photos are listed in `backend/data/demo_photos/library.json` (gitignored) with their page text and chapter, and recognised on upload by a picture fingerprint (`app/services/photo_library.py`). A page that is not from a library chapter (another publisher's book) can carry its own packs there, listed under `packs` by language; Generate finds them again from the stored photo. No model reads a photo: an unknown photo gets the fake reader's placeholder text.
  - Preset chapters: `app/library/ncert_chapters.json` (real NCERT class 3-6 chapters, English editions: titles and links only) and `app/library/samacheer_placeholders.json` (made-up placeholders until the Tamil Nadu books are added). Subjects follow each board: NCERT classes 3-5 have "The World Around Us" (`evs`).
  - Textbook text is downloaded by `npm run textbooks` (`app/library/ncert.py`) into `backend/data/textbooks`, which git ignores. Never commit textbook text or PDFs: the books are copyright ("all rights reserved").
- `frontend/`: React, TypeScript and Vite. All backend calls go through `src/api/`. Teacher and student screens live under `src/features/`.
  - Teacher (`src/features/teacher/`): `TeacherRail.tsx` (the strip of icons down the left that moves between Make a new lesson, Recent lessons, Your classes and Manage students; the first three are views of `/teacher`, chosen by `?view=`), `StartLesson.tsx` (chapter or photo), `PhotoDraft.tsx` (check the text from a photo, link a chapter), `LessonContent.tsx` and `Worksheets.tsx` (preview), `PrintSheets.tsx`, `PublishPanel.tsx` (share and stop sharing), `ResultsPanel.tsx` (exit-ticket results), `StudentsPage.tsx` (add a student, give a student a new password). The account menu shared by both roles is `src/features/auth/UserMenu.tsx`, with `ChangePassword.tsx` for one's own password. API calls in `src/api/lessons.ts` and `src/api/teacher.ts`.
  - Student (`src/features/student/`): `StudentHome.tsx` ("My trail") and `TopicPages.tsx` (a lesson's three versions, a version's page, the exit ticket). API calls in `src/api/student.ts`. Students never see answers, pathway names or the symbol mapping.
  - Look and feel is design direction D, "Jungle Trail": colours and shared styles as CSS variables in `src/styles/global.css`, fonts bundled in `src/main.tsx`, SVG drawings in `src/components/illustrations.tsx`. Mockup: https://claude.ai/artifact/HHxz5rKWcxKegkM1jxow4x
- `scripts/backend.mjs`: cross-platform backend tasks used by the npm scripts.

## Rules for this repo

- Do not commit or push without the user's confirmation.
- Free and open-source models only; no paid APIs (SKILL.md section 5).
- Tests never call live models: use the fake provider and fixtures.
- Backend packages: add to `backend/pyproject.toml`, install, then regenerate `backend/requirements.lock` with `pip freeze --exclude-editable` from a clean environment.
- Only fictional student data, ever.
