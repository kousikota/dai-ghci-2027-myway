# MyWay implementation plan

The working plan for the GHCI hackathon prototype. Product rules live in
`.claude/skills/myway/SKILL.md`; this file says how and in what order we build. Update it when
scope or a milestone changes.

## 1. Goal

A working prototype, not a mock-up. A teacher signs in and turns a photo or a preset chapter into
three look-alike learning pathways with visuals, exit tickets and audio, in English, Tamil or Hindi.
The teacher reviews, prints or downloads them, and publishes them to a class. A student signs in,
opens any version, listens, downloads, and answers the exit tickets. The teacher sees the results.

Constraints:
- 3-5 seeded demo users with fictional data.
- Free and open-source models only.
- Runs on one laptop: Windows, NVIDIA RTX A1000 with 6 GB, 32 GB RAM.

## 2. Architecture

```
React app (teacher and student screens; images compressed in the browser)
        │  HTTP + secure session cookie
        ▼
FastAPI backend
  api/routes   →  services  →  providers (interfaces)  →  storage (SQLite + files folder)
        │                          │
        │                          ├─ free hosted model for text: Gemini free tier or Groq free plan,
        │                          │  chosen in M3. Receives textbook content only, never student data.
        │                          └─ fake provider: fixed outputs for tests and offline demos
        ▼
Worker process (own Python environment, uses the laptop GPU)
  • speech: Indic Parler-TTS → MP3
  • local OCR: Bodhan Indic OCR, if it wins the M3 comparison
  • PDF rendering: headless Chromium
  Picks up jobs from a job table in SQLite; screens poll for progress.
```

Key decisions:
- **Data shapes are defined once.** Pydantic models in the backend are the single source; the frontend's TypeScript types are generated from the backend's OpenAPI description.
- **One prompt per pathway** on a shared base prompt; pathways run in parallel within rate limits. Exit tickets are generated once. The validator (ported from `build_worksheets.py`) compares the three results.
- **Teacher approval comes first:** nothing is printed or published before the teacher approves.
- **Sign-in:** teachers use email and password; students use a username (`<grade><section><roll>`, such as `4A24`) and password. Passwords are Argon2 hashes, sessions use HTTP-only cookies, and access is checked by role on every request.
- **Heavy machine-learning code is kept out of the API process,** so the API stays light and starts quickly.

## 3. Repository structure

```
dai-ghci-2027-myway/
├── .claude/skills/myway/        # product and engineering rules, content standard, prototype script
├── backend/
│   ├── pyproject.toml
│   ├── .env.example
│   ├── app/
│   │   ├── main.py, config.py
│   │   ├── api/routes/          # auth, lessons, packs, publish, student, health
│   │   ├── auth/                # password hashing, sessions, role guards, username generator
│   │   ├── schemas/             # Pydantic: users, lessons, packs, exit tickets
│   │   ├── services/            # ingestion, extraction, generation, validation, export, publishing
│   │   ├── providers/           # interfaces + gemini / groq / ollama / fake
│   │   ├── prompts/             # versioned prompt files
│   │   ├── storage/             # SQLite models and queries
│   │   └── templates/print/     # handout, exit-ticket, teacher-key templates
│   ├── app/seed.py              # demo teacher, classes 4A and 6B, 4 fictional students
│   ├── app/library/             # chapter lists (committed) and the one-time NCERT download
│   └── tests/                   # unit/, api/, fixtures/
├── worker/
│   ├── pyproject.toml           # torch, transformers, parler-tts, playwright
│   └── myway_worker/            # job loop, tts.py, ocr.py, pdf.py
├── frontend/
│   ├── package.json
│   └── src/
│       ├── api/                 # central client + generated types
│       ├── features/auth/
│       ├── features/teacher/    # Start, ReviewText, Generate, Editor, Outputs, Publish, Results
│       ├── features/student/    # Home, TopicView, ExitTicket
│       ├── components/
│       └── styles/
├── e2e/                         # Playwright tests against the fake provider
├── docs/implementation-plan.md
├── CLAUDE.md
└── README.md
```

## 4. Dependencies

Packages are added at their latest version when each milestone needs them, and locked from then on.

| Part | Packages | Added in |
|---|---|---|
| Backend | `fastapi`, `uvicorn[standard]`, `pydantic`, `pydantic-settings` | M0 |
| Backend | `sqlalchemy`, `argon2-cffi` | M1 |
| Backend | `python-multipart`, `pillow`, `pypdf` | M2 |
| Backend | `jinja2` (print templates) | M6 |
| Backend | `google-genai` and/or `groq` | M3 |
| Backend (dev) | `pytest`, `httpx2` (Starlette's test client now prefers it over `httpx`), `ruff`, `mypy` | M0 |
| Worker | `torch` (CUDA build), `transformers`, `parler-tts`, `soundfile`, `playwright`; ffmpeg installed on the machine | M6 |
| Frontend | `react`, `react-dom`, `react-router-dom`, `@tanstack/react-query` | M0 |
| Frontend | `@fontsource/noto-sans-tamil`, `@fontsource/noto-sans-devanagari`, `@fontsource/baloo-2`, `@fontsource/lexend` (direction D) | D1 |
| Frontend (dev) | `vite`, `@vitejs/plugin-react`, `typescript`, `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`, `axe-core` (used directly; `vitest-axe` is unmaintained), `eslint` with `typescript-eslint` and the React hooks and refresh plugins | M0 |
| Frontend (dev) | `openapi-typescript` | M5 |
| End-to-end tests | `@playwright/test` | M8 |

Runtimes: Python 3.12 (`py -3.12`), Node 20.

## 5. Milestones

Each milestone is small enough to review on its own. Stop for review after each one. Never commit
or push without the user's confirmation.

### M0: Foundation
- 0.1 Backend skeleton: settings and `GET /api/health`, with a test.
- 0.2 Frontend skeleton: Vite, React and TypeScript, with an app shell, a teacher route and a student route, and a test.
- 0.3 Frontend calls the health check through the central API client, with loading and error states.
- 0.4 Tooling: `.gitignore`, `.env.example`, `CLAUDE.md`, README setup steps, and one command each for lint and tests.

**Done when:** both apps start, and all lint and tests pass.

### M1: Accounts and access
- 1.1 User and class models; teacher (email) and student (username) records; optional display name with a consent flag.
- 1.2 Username generator (`4A24`), with tests for format, duplicates and invalid input.
- 1.3 Argon2 password hashing, sign-in and sign-out, session cookie, and role guards.
- 1.4 Seed script: one teacher, 4 fictional students in two classes (4A and 6B).
- 1.5 Sign-in screens for teacher and student, routed to separate home screens.
- 1.6 Teacher sign-up page, as a preview: it checks the details but creates no account, and says so. The prototype signs in with the seeded demo accounts. A later phase makes sign-up create real teacher accounts, then lets teachers create classes and students (the roster, P1).

**Done when:** seeded users sign in; students can't reach teacher endpoints; access-control tests pass.

### Design track: D0-D2
Runs beside the main milestones. The teacher side is calm and clear; the student side is warm and
playful. Rules for every design task:

- The three versions look equally attractive, each with its own colour, icon and name.
- Colour is never the only signal.
- Text contrast meets WCAG AA, and touch targets are at least 44 px.
- Fonts are easy to read and cover Tamil and Devanagari.
- Pictures are original SVG drawings: no photos, and no copyrighted characters.
- Printed handouts stay black and white.

- D0 Clickable mockup of style directions: start page, teacher sign-in, student home, and a topic with its three versions. Done, on a design canvas with five directions (A Mango Morning, B Peacock and Chalk, C Rangoli, D Jungle Trail, E Night Sky). **Chosen: D, Jungle Trail.**
  - Fonts: Baloo 2 for headings, Lexend for body text, Noto Sans Tamil and Noto Sans Devanagari.
  - Colours:
    - leaf green `#2B8A3E` and `#237032`, ink `#1A2E1F`, sky `#DFF3FF`, grass `#B2F2BB` and `#8CE99A`
    - sun `#FFD43B`, clay `#E8590C`, wood `#8B5E3C`
  - Version colours:
    - Explore more: blue `#1864AB` on `#D0EBFF`
    - Step by step: amber `#8A5A00` on `#FFF3BF`
    - Read and listen: berry `#862E9C` on `#F3D9FA`
  - Look:
    - lessons are "stops" on a trail and versions are "trails"
    - a wooden signboard for titles
    - Gaja the elephant is the guide; the name is a placeholder
  - The teacher side keeps a calm light-green background and plain cards.
- D1 Look and feel in direction D:
  - shared colours, fonts and button and card styles as CSS variables
  - fonts bundled locally
  - restyle the start page and both sign-in screens (teacher and student)
  - the student sign-in gets a friendly hint for the class code and the mascot
- D2 Student screens in the chosen style:
  - student home and the topic page with its three versions
  - built as part of M7, so D2 is done when M7's screens match the mockup

**Done when:** D1's screens match the chosen direction, and existing tests and accessibility checks still pass.

### M2: Content data and the fake pipeline
- 2.1 Pack schema (pathways, exit tickets, audio scripts, teacher notes), validated against `example-spec.json`.
- 2.2 Validation service ported from `build_worksheets.py`, with a test per rule.
- 2.3 Provider interfaces and the fake provider.
- 2.4 Preset chapter library, listed by board, grade and subject through an endpoint.
  - NCERT: the real class 3-6 chapters, English editions (13 books, 150 chapters). Subjects follow NCERT: classes 3-5 have Maths, English and "The World Around Us"; class 6 has Maths, English, Science and Social Science.
  - The chapter list (titles, book, link) is committed. The chapter text is downloaded once from ncert.nic.in by `npm run textbooks` into `backend/data/textbooks`, which git ignores: the books say "all rights reserved", so the text stays on the team's machines. Ask NCERT's Publication Division for permission before any public use.
  - Only English text extracts cleanly. The Tamil and Hindi editions' PDFs scramble the letters, so they need OCR (M3).
  - Samacheer Kalvi: placeholder chapters (3 per subject per class, made-up summaries) until the team downloads the real books by hand from the Tamil Nadu SCERT site, whose textbook API refuses outside requests.
- 2.5 Endpoints: create a lesson (image or preset), generate, read, edit, approve, publish to a class, list a student's topics, submit exit-ticket answers, read results.

**Done when:** the whole journey works through the API using the fake provider, with API tests.

Built in M2, ahead of later milestones: photo upload checks (type, size, rotation, resizing, metadata removed; part of 4.1), and the backend for publishing, student topics, exit-ticket answers and results (the API side of 7.1, 7.2, 7.4 and 7.5). Published lessons cannot be edited yet.

### M3: Provider comparison (time-boxed to one day)
- 3.1 Collect 10 sample photos: English, Tamil and Hindi; printed pages, blackboard and notes.
- 3.2 Text extraction: Gemini vision vs Bodhan Indic OCR vs Tesseract (error rate, time).
- 3.3 Generation: Gemini vs Groq vs local Gemma 4 (valid output rate, time, review of Tamil and Hindi wording).
- 3.4 Speech: Indic Parler-TTS vs Bodhan Indic Speak on the laptop GPU (speed, naturalness).
- 3.5 Record the results and choices in `references/providers.md`.

**Done when:** a provider is chosen for each service, with the evidence recorded.

### M4: Real extraction and generation
- 4.1 Image upload: type and size checks, rotation fix, resizing. (Done in M2.)
- 4.2 Extraction provider: text plus unreadable parts; endpoint for the teacher's correction.
- 4.3 Prompt files: shared base plus one per pathway, plus exit tickets and audio scripts.
- 4.4 Generator: pathways in parallel, SVG visuals, schema validation, one repair attempt, clear errors.
- 4.5 Timing log against the 60-second target.

**Done when:** a real photo and a preset chapter each produce a valid draft pack in all three languages, and the time is measured.

### M5: Teacher screens
- 5.1 Start screen: upload or camera, or a preset chapter from dropdowns; browser-side compression.
- 5.2 Review-text screen with unreadable parts highlighted.
- 5.3 Generation progress, with error and retry states.
- 5.4 Pack editor: three tabs, validation messages and the "please check" list; approve button.

**Done when:** a teacher goes from photo to an approved pack in the browser.

### M6: Outputs
- 6.1 Print templates for handouts, exit tickets and the teacher key; print with part selection.
- 6.2 Worker process with the job table; PDF rendering in headless Chromium, with fonts bundled.
- 6.3 Speech generation to MP3 in the worker; the phone's built-in voice as fallback.
- 6.4 Download choices (PDF, MP3, both) for teachers; teacher-key access restricted to teachers.

**Done when:** every combination of print parts and download formats works; each handout fits one A4 page.

### M7: Publishing and student screens
- 7.1 Publish a topic to a class (teacher only).
- 7.2 Student home: topics published to their class.
- 7.3 Topic view: any or all of the three versions under student-facing names, audio player, print and download.
- 7.4 Exit tickets on screen, with answers stored per username.
- 7.5 Teacher results view per topic.

**Done when:** a student uses published content and answers the exit tickets; the teacher sees the results; the student screens match the chosen design (D2).

### M8: End-to-end tests and demo
- 8.1 Playwright tests of the full teacher and student journeys, using the fake provider.
- 8.2 Demo script, seeded demo data, and sample photos.
- 8.3 Timing check and a rehearsal on the laptop (other devices join over local Wi-Fi).

**Done when:** the demo runs end to end twice in a row without manual fixes.

If time runs short, M0-M6 is already a complete teacher-only demo, and M7 is added on top.

## 6. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Free-tier limits or terms change before the demo | Fake provider plus a local model as fallback; switching is configuration only. |
| Tamil and Hindi wording or grade level is off | Native-speaker review in M3 and M4; the teacher edits before approving. |
| Speech generation is slow on a 6 GB GPU | It runs in the background; the phone's built-in voice as fallback. |
| Hard-to-read photos | The teacher corrects the text; unreadable parts are flagged. |
| Licence limits on open models (Bodhan's licence on hosting as a service) | Fine for a local demo; review before any public deployment. |
| Scope: M7 is large | M0-M6 is a complete demo on its own. |
| Missing the 60-second target | Measured from M4; parallel pathway calls; audio finishes in the background. |

## 7. Data and privacy in the prototype

- Only fictional students and teachers, labelled as demo data. No real children's names, photos or answers.
- Sample pages are photographed or downloaded by the team; no photos of real children or classrooms.
- Student names are stored only with recorded parental consent (SKILL.md section 7); the demo shows the consent flag working.
- Only textbook content goes to the hosted model, never user data.

## 8. Cost plan for a real product

The prototype costs nothing to run because it uses free tiers and the team laptop. A real product
cannot be guaranteed free: hosting, storage, bandwidth and model compute all cost something. The
aim is a cost close to zero per student, and these choices get there:

1. **Generate once, serve many times.** Packs for preset chapters are generated once per chapter and language, then reused by every teacher and student. Serving stored files is nearly free and can sit behind a free content-delivery tier. Only teachers' own photos need fresh generation.
2. **Open-weight models on our own server.** Speech, OCR and text models with open weights (AI4Bharat, Bodhan, Gemma, Sarvam open weights) have no per-use fees. We pay only for the machine, and a small GPU server can serve many schools when most content is pre-generated.
3. **Do work on the user's device where possible:** image compression in the browser, and playback of downloaded audio offline.
4. **Public infrastructure and grants.** Bodhan's models are free for nonprofit, government and academic users, and AI4Bharat's are open source. Cloud credits for nonprofits and education, CSR funding, or partnership with a state education department (for example Samagra Shiksha) can cover hosting.
5. **Stay switchable.** Every provider sits behind an interface, so a cheaper or free option can replace another without code changes.

Free hosted tiers (Gemini, Groq) suit the prototype, not production: limits are low, terms can
change, and Gemini's free tier uses submitted content to improve Google's products.

The Claude API is not part of the app. Claude Code is the team's development tool, billed through
the team's own subscription, and the code it writes has no dependency on it.
