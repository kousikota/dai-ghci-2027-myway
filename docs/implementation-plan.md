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
- The laptop is an office machine: company policy allows no AI model installs and no calls to
  hosted AI services from it. So the prototype runs no AI model of its own (see section 2).
- The demo is a recorded video on this laptop, not a live session.

## 2. Architecture

The prototype:

```
React app (teacher and student screens; images compressed in the browser;
           audio read aloud by the browser's built-in voices)
        │  HTTP + secure session cookie
        ▼
FastAPI backend
  api/routes  →  services  →  storage (SQLite + files folder)
                    │
                    ├─ ready-made packs: backend/data/packs/<chapter id>.<language>.json
                    ├─ demo photo library: each prepared photo with its pack, matched by an
                    │  image fingerprint (no AI)                                   [M3, 3.2]
                    └─ fake provider: fixed outputs for tests
```

**Ready-made content.** The packs (three pathways, exit tickets, audio scripts, teacher key) are
made ahead of time with Claude Code and the `myway` skill, from the downloaded NCERT text, then
checked by the app's validator and reviewed by the team. Generate serves the stored pack for the
chapter and language, so it is instant. `MYWAY_READY_MADE_ONLY=true` makes the demo refuse lessons
without a pack instead of falling back to the fake provider. The packs are adapted from copyright
books, so they stay in `backend/data`, which git ignores.

**Demo photos.** The team prepares the demo photos ahead of time and stores each one with its
extracted text and pack. An uploaded photo is matched to a stored one by a perceptual hash
(Pillow, no AI); a photo that matches nothing gets a clear message.

**A real product** would replace the ready-made library with live providers behind the same
interfaces (`app/providers/`): an open-weight text model, OCR and speech on the team's own server,
with heavy model work in a separate worker process. Candidates are in
`.claude/skills/myway/references/providers.md`.

Key decisions:
- **Data shapes are defined once.** Pydantic models in the backend are the single source; the frontend's TypeScript types are generated from the backend's OpenAPI description.
- **One prompt per pathway** on a shared base prompt; pathways run in parallel within rate limits. Exit tickets are generated once. The validator (ported from `build_worksheets.py`) compares the three results.
- **Teacher approval comes first:** nothing is printed or published before the teacher approves.
- **Sign-in:** teachers use email and password; students use a username (`<grade><section><roll>`, such as `4A24`) and password. Passwords are Argon2 hashes, sessions use HTTP-only cookies, and access is checked by role on every request.
- **No AI model in the app.** Content is made ahead of time (above); audio uses the browser's built-in voices; printing and PDFs use the browser's print dialog. The only thing added to the laptop is Windows' own Tamil and Hindi voices (see 6.3).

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
│   ├── app/seed.py              # demo teacher, classes 3A, 4A, 4B, 5A and 6B, 10 fictional students
│   ├── app/library/             # chapter lists (committed) and the one-time NCERT download
│   ├── data/                    # git-ignored: textbooks/, packs/ (+ preview/), demo_photos/
│   └── tests/                   # unit/, api/, fixtures/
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
| Backend | `jinja2` (print templates), if the templates move to the backend | M6 |
| Backend (dev) | `pytest`, `httpx2` (Starlette's test client now prefers it over `httpx`), `ruff`, `mypy` | M0 |

M3 added no packages: the demo photo matching uses Pillow, which is already installed. The AI and
speech packages once planned (`google-genai`, `groq`, `torch`, `parler-tts`, a worker process) are
not used in the prototype; they belong to a real product.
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
- 1.4 Seed script: one teacher, 10 fictional students in five classes (3A, 4A, 4B, 5A and 6B), so every class from 3 to 6 has students. 3A was added for the class 3 demo photo, and 4B to show a lesson shared with two sections.
- 1.5 Sign-in screens for teacher and student, routed to separate home screens.
- 5.4 Teacher navigation: a narrow strip of icons down the left of the teacher's home and Manage students pages (along the top on a narrow screen). Each icon names itself on hover or focus and the current one is marked. Make a new lesson, Recent lessons (grouped by subject, each subject opening and closing) and Your classes are separate views of the home page (`/teacher`, `/teacher?view=lessons`, `/teacher?view=classes`), so nothing sits below the fold.
- 1.7 Account menu and adding students. A round user button on the teacher's and the student's pages opens a panel with who is signed in (teacher: name, email, classes and students; student: username, class, section and roll number, never a name) and Sign out. From the strip of icons, the "Manage students" page (`/teacher/students`) adds a student from class, section, roll number and a password (`POST /api/teacher/students`): the username is made by the server, a new section becomes a new class, a roll number already used or a class of another teacher is refused, and the password is shown once and never sent back. Passwords: anyone signed in changes their own in the account menu, giving the current one (`POST /api/auth/password`); on the Students page a teacher chooses a class and one of its students and sets a new password (`PUT /api/teacher/students/{id}/password`), shown once. Editing and deleting students are not built.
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
- Printed handouts are colourful but photocopy-safe: dark text on light colour, one colour per section (never per pathway), and nothing that depends on colour alone.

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
  - Only English text extracts cleanly. The Tamil and Hindi editions' PDFs scramble the letters, so the Tamil and Hindi packs are adapted from the English ones.
  - Samacheer Kalvi: placeholder chapters (3 per subject per class, made-up summaries) until the team downloads the real books by hand from the Tamil Nadu SCERT site, whose textbook API refuses outside requests.
- 2.5 Endpoints: create a lesson (image or preset), generate, read, edit, approve, publish to a class, list a student's topics, submit exit-ticket answers, read results.

**Done when:** the whole journey works through the API using the fake provider, with API tests.

Built in M2, ahead of later milestones: photo upload checks (type, size, rotation, resizing, metadata removed; part of 4.1), and the backend for publishing, student topics, exit-ticket answers and results (the API side of 7.1, 7.2, 7.4 and 7.5). Published lessons cannot be edited yet.

### M3: Ready-made content (replaces the provider comparison)
The provider comparison was dropped: the office laptop may not install models or call hosted AI
services (section 1).
- 3.1 Ready-made pack library in the app: Generate uses a stored pack when one exists; `MYWAY_READY_MADE_ONLY`; the chapter list shows which languages have one; a damaged pack is reported. **Done.**
- 3.2 Demo photo library: the team's prepared photos are listed in `backend/data/demo_photos/library.json` (gitignored) with the text on the page and the library chapter the page is from. An uploaded photo is matched by a difference hash made with Pillow, so a resized, re-saved, brighter or darker copy is recognised; a different photograph of the same page is not. A recognised photo brings its text and title, is linked to its chapter, and takes the chapter's board, class and subject whatever was chosen on the form. **Done** for four photos, each with an English pack: NCERT class 6 Science "Beyond Earth" (page 233, Stars and Constellations); class 3 English "Thank God!"; a whiteboard of factor trees, linked to class 6 Maths "Prime Time" as its second lesson (prime factorisation); and a "Decimals" page from another publisher's class textbook. That last page is not in the library, so a known photo can now carry its own pack (`packs` in library.json), which Generate finds again from the stored photo.
- 3.3 Packs for the demo scope: NCERT classes 4, 5 and 6, 2 chapters per subject (20 chapters) in English, plus Tamil and Hindi for Equal Groups (class 4), Journey of a River (class 5) and Exploring Magnets (class 6): 26 packs. Each passes the validator and a check that no run of 10 or more words is copied from the book. **Done**; the Tamil and Hindi packs need one read by a native speaker.
- 3.4 Colourful, photocopy-safe handouts: one colour per section, never per pathway; classes 3-4 also get section icons and a decorated header. **Done.**
- 3.5 Docs: this plan, `providers.md` and `SKILL.md`. **Done.**
- 3.6 One lesson, one part of a chapter. A pack teaches one idea on one A4 page, not a whole chapter, and the app now says so: every pack has a part name and a one-line "covers" note, shown when the teacher chooses a chapter and used in the lesson's title ("Equal Groups: Groups and tens"). A chapter can hold up to 9 prepared lessons, and the teacher picks the part; a photo can be linked to a part. All 22 prepared chapters are labelled. Equal Groups (class 4) is covered in full, as six lessons: groups and tens; jumps and common multiples; the doubling magic; hundreds and bigger numbers; division by taking away groups; sharing equally, and patterns. All six are in English, Tamil and Hindi; the Tamil and Hindi versions of parts 2 to 6 were adapted from the English and need a native speaker's read. The other chapters still have one lesson each. **Done**; covering every chapter in full is not planned for the demo.
- 3.7 Hints on two versions. Scaffolded Learning questions keep their one or two hints that get stronger; every Accessible Learning question now has one very short hint (a few words pointing to the picture, the Big idea or the first move, never the answer). Curiosity Booster has none. All 33 packs have them, the validator warns when either version has no hints, and the briefs and content standard say so. The audio scripts were not changed. **Done**; the Tamil and Hindi hints need a native speaker's read.

**Done when:** every demo chapter serves its pack in each of its languages, and each demo photo finds its pack.

### M4: Photo flow on ready-made content
- 4.1 Image upload: type and size checks, rotation fix, resizing. (Done in M2.)
- 4.2 Extraction from the demo photo library: the matched photo's stored text, with any unreadable parts, for the teacher to review and correct; an unknown photo gets a clear message.
- 4.3 The lesson made from a matched photo uses that photo's pack.
- 4.4 Timing log: a ready-made pack is served in well under the 60-second target; record it.

**Done when:** each demo photo and each demo chapter produces a valid draft pack, and the time is measured.

### M5: Teacher screens
- 5.1 Start screen: upload or camera, or a preset chapter from dropdowns; browser-side compression. One form for both: a chapter by board, class, subject and chapter; a photo by the teacher's own class (which gives the board and grade) and subject. In the demo, a chapter without a ready-made pack in the chosen language is refused before a draft is saved.
- 5.2 Review-text screen with unreadable parts highlighted: the photo beside the text read from it, a title, and one button that saves the corrections and makes the content.
- 5.3 Generation progress, with error and retry states.
- ~~5.4 Pack editor and approve button~~: dropped (the user's decision, 2026-12-26). Teachers view the three versions, the "please check" list, the exit tickets and the key, but do not edit them in the app; publishing (7.1) stands in for approval.

**Done when:** a teacher goes from a photo or a chapter to a pack to review in the browser.

### M6: Outputs
- 6.1 Print templates for handouts, exit tickets and the teacher key, in the app's style (as `build_worksheets.py` makes them); print with part selection. Each handout must fit one A4 page, in Tamil and Hindi too (they run about 20-26% longer than English); the picture may then be shown larger.
- 6.2 PDF through the browser's print dialog ("Save as PDF"), with fonts bundled in the app.
- 6.3 Audio: each version's own script read aloud by the browser's built-in voices (Web Speech API), choosing an English, Tamil or Hindi voice; play, pause and replay. If the laptop has no Tamil or Hindi voice, say so on screen and show the script. The demo laptop has Windows' Tamil (Valluvar) and Hindi (Hemant, Kalpana) voices installed from Windows Settings, and all three languages were heard reading aloud in Chrome on 2026-12-29; the demo runs on this laptop. MP3 download is dropped for the prototype.
- 6.4 Downloads for teachers: PDF of the chosen parts and the audio scripts as text; teacher-key access restricted to teachers.

**Done when:** every combination of print parts works; each handout fits one A4 page; each version's audio plays in each language.

### M7: Publishing and student screens
- 7.1 Publish a topic to a class (teacher only). On the lesson page, once its content is made: the teacher ticks their classes and publishes. Only the sections of the lesson's own class number are offered (a Class 4 lesson: 4A and 4B, never 3A or 6B), and the server refuses any other; those on the lesson's board are ticked to start with. A teacher with no class of that number is told so; publishing approves the lesson after the same checks, and a published lesson can no longer be changed.
- 7.2 Student home: "My progress" (a bar and "2 of 6 lessons finished") and "My trail", with three tabs, New, In progress and Finished, each with its count. A tab lists its lessons by subject and then by chapter, a chapter's parts in book order, as compact rows; finished lessons can be opened again. A lesson is finished once both sets of questions are answered. A count of exit tickets to do stays in the greeting. A Tamil or Hindi lesson appears under its own-language title and chapter name, taken from its content; the teacher's screens keep the library's English names.
- 7.3 Topic view: any or all of the three versions under student-facing names, read aloud by the browser's voice, print and download as PDF. Each trail page has its audio (play, pause, stop, and the words), its summary and its worksheet, and prints the worksheet on one A4 page.
- 7.4 Exit tickets on screen, with answers stored per username: slip A "before you start" and slip B "when you finish", each answered once. Under the questions, "How did this feel?" with three faces (Easy, Okay, Hard), as on the printed slip: optional, stored with the slip, and not one of the two questions. Interface words are English for now; Tamil and Hindi interface words are to be agreed (SKILL.md section 1).
- 7.5 Teacher results view per topic. On the lesson page, once it is shared: per class, how many students answered each slip, each question with its answer and how many got it right, each student's answers marked right or not, and the students with fewer than half right after the lesson ("may need help"). Also how each slip felt: a count of each face per class, and each student's choice. Names only where consent is recorded, usernames otherwise. "Check for new answers" fetches them again.
- 7.6 Stop sharing: on the lesson page, each class it is shared with has "Stop sharing", which asks first. That class's students no longer see the lesson; their exit-ticket answers are kept and show again if it is shared again. Once no class has it, the lesson is approved but not published, and can be changed again (then it needs the checks again before sharing).

**Done when:** a student uses published content and answers the exit tickets; the teacher sees the results; the student screens match the chosen design (D2).

### M8: End-to-end tests and demo
- 8.1 Playwright tests of the full teacher and student journeys, using the fake provider.
- 8.2 Demo script that uses only the prepared chapters and photos, with `MYWAY_READY_MADE_ONLY=true`; seeded demo data.
- 8.3 Rehearsal and recording on the laptop.

**Done when:** the demo runs end to end twice in a row without manual fixes, and the video is recorded.

If time runs short, M0-M6 is already a complete teacher-only demo, and M7 is added on top.

## 6. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Only prepared chapters and photos work in the demo | The demo script uses only those; `MYWAY_READY_MADE_ONLY=true` gives a clear message for anything else. Say in the video that content was prepared ahead. |
| The packs live only on the laptop (not in git) | Keep a backup copy of `backend/data`; the generator scripts can rebuild the packs. |
| Tamil and Hindi wording or grade level is off | Native-speaker read of the six packs before recording; the teacher edits before approving. |
| The laptop has no Tamil or Hindi browser voice | Closed for the demo laptop: the Windows voices are installed and confirmed in Chrome (6.3). Any other machine needs the same two voices; adding a Windows language voice is a software install, so ask first. Fallback: show the script. |
| A demo photo doesn't match its stored copy | Take the demo photos once and upload the same files; test each in a rehearsal. |
| Judges ask how this scales without ready-made content | Section 8 and `providers.md`: open-weight models on a server, behind the same interfaces. |
| Copyright of NCERT text in a public video | Show brief excerpts only, or ask NCERT's Publication Division first. |
| Scope: M7 is large | M0-M6 is a complete demo on its own. |

## 7. Data and privacy in the prototype

- Only fictional students and teachers, labelled as demo data. No real children's names, photos or answers.
- Sample pages are photographed or downloaded by the team; no photos of real children or classrooms.
- Student names are stored only with recorded parental consent (SKILL.md section 7); the demo shows the consent flag working.
- The app sends nothing to any AI service. The ready-made packs were made in Claude Code from textbook text only; no student data was ever involved.

## 8. Cost plan for a real product

The prototype costs nothing to run: it serves ready-made content from the team laptop. A real product
cannot be guaranteed free: hosting, storage, bandwidth and model compute all cost something. The
aim is a cost close to zero per student, and these choices get there:

1. **Generate once, serve many times.** Packs for preset chapters are generated once per chapter and language, then reused by every teacher and student. Serving stored files is nearly free and can sit behind a free content-delivery tier. Only teachers' own photos need fresh generation.
2. **Open-weight models on our own server.** Speech, OCR and text models with open weights (AI4Bharat, Bodhan, Gemma, Sarvam open weights) have no per-use fees. We pay only for the machine, and a small GPU server can serve many schools when most content is pre-generated.
3. **Do work on the user's device where possible:** image compression in the browser, and playback of downloaded audio offline.
4. **Public infrastructure and grants.** Bodhan's models are free for nonprofit, government and academic users, and AI4Bharat's are open source. Cloud credits for nonprofits and education, CSR funding, or partnership with a state education department (for example Samagra Shiksha) can cover hosting.
5. **Stay switchable.** Every provider sits behind an interface, so a cheaper or free option can replace another without code changes.

Free hosted tiers (Gemini, Groq) would not suit production: limits are low, terms can change, and
Gemini's free tier uses submitted content to improve Google's products.

The Claude API is not part of the app. Claude Code is the team's development tool, billed through
the team's own subscription. For the prototype it also wrote the ready-made packs ahead of time
(point 1 above, done by hand); the app has no dependency on it, and a real product would make the
packs with open-weight models (point 2).
